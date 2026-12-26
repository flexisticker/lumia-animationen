// Startprogramm der Windows-Fassung: Symbol neben der Uhr, startet den Server (Node.js) unsichtbar, hält ihn am Laufen und schaltet Updates um.
// Startet eine neue Fassung nicht, geht es von selbst auf die vorige zurück. Übersetzt mit csc aus .NET Framework 4 (in Windows 10/11 enthalten, C# 5).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Micha’s Live Studio")]
[assembly: AssemblyProduct("Micha’s Live Studio")]
[assembly: AssemblyVersion("1.0.0.0")]

static class LiveStudio
{
    const int PORT = 8120, NEUSTART = 3, UMSCHALTEN = 4, BELEGT = 5, PROBE_SEKUNDEN = 120;
    const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static readonly string Exe = Assembly.GetExecutingAssembly().Location;
    static readonly string Programm = Path.GetDirectoryName(Exe);
    static readonly string Basis = Environment.GetEnvironmentVariable("LS_BASIS") ?? Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Live-Studio");
    static readonly object Schloss = new object();
    static volatile bool ende, neu;
    static Process prozess;
    static NotifyIcon symbol;
    static SynchronizationContext fenster;
    static StreamWriter protokoll;

    static string Adresse(string pfad) { return "http://127.0.0.1:" + PORT + pfad; }
    static string Datei(string name) { return Path.Combine(Programm, name); }
    static string Lies(string name) { try { return File.ReadAllText(Datei(name)).Trim(); } catch { return ""; } }
    static void Schreib(string name, string text) { File.WriteAllText(Datei(name), text); }
    static void Weg(string name) { try { File.Delete(Datei(name)); } catch { } }
    static void Oeffnen(string ziel) { try { Process.Start(new ProcessStartInfo(ziel) { UseShellExecute = true }); } catch (Exception e) { Log("Öffnen: " + e.Message); } }

    static void Log(string text)
    {
        lock (Schloss) try
        {
            if (protokoll == null)
            {
                string ordner = Path.Combine(Basis, "protokoll"), f = Path.Combine(ordner, "live-studio.log");
                Directory.CreateDirectory(ordner);
                if (File.Exists(f) && new FileInfo(f).Length > 5000000) { File.Delete(f + ".alt"); File.Move(f, f + ".alt"); }
                protokoll = new StreamWriter(new FileStream(f, FileMode.Append, FileAccess.Write, FileShare.ReadWrite), new UTF8Encoding(false)) { AutoFlush = true };
            }
            protokoll.WriteLine(DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss ") + text);
        }
        catch { }
    }
    static void Hinweis(string text, ToolTipIcon art)
    {
        fenster.Post(delegate { if (symbol != null) symbol.ShowBalloonTip(8000, "Micha’s Live Studio", text, art); }, null);
    }

    [STAThread]
    static int Main(string[] args)
    {
        bool beenden = Array.IndexOf(args, "--beenden") >= 0, still = Array.IndexOf(args, "--autostart") >= 0;
        bool erster;
        using (var signal = new EventWaitHandle(false, EventResetMode.ManualReset, @"Local\LiveStudio-Beenden"))
        using (var mutex = new Mutex(false, @"Local\LiveStudio-Programm"))
        {
            try { erster = mutex.WaitOne(0); } catch (AbandonedMutexException) { erster = true; }
            if (beenden)
            {
                if (erster) { mutex.ReleaseMutex(); return 0; }
                signal.Set();
                bool frei; try { frei = mutex.WaitOne(20000); } catch (AbandonedMutexException) { frei = true; }
                if (frei) mutex.ReleaseMutex();
                return frei ? 0 : 1;
            }
            if (!erster) { Oeffnen(Adresse("/studio")); return 0; }
            signal.Reset();
            Application.EnableVisualStyles();
            fenster = new WindowsFormsSynchronizationContext();
            SynchronizationContext.SetSynchronizationContext(fenster);
            symbol = new NotifyIcon { Icon = Icon.ExtractAssociatedIcon(Exe), Text = "Micha’s Live Studio", ContextMenuStrip = Menue(), Visible = true };
            symbol.DoubleClick += delegate { Oeffnen(Adresse("/studio")); };
            symbol.BalloonTipClicked += delegate { Oeffnen(Adresse("/studio")); };
            new Thread(delegate() { signal.WaitOne(); fenster.Post(delegate { Application.Exit(); }, null); }) { IsBackground = true }.Start();
            var lauf = new Thread(Betrieb) { IsBackground = true }; lauf.Start();
            new Thread(delegate() { ErsteSeite(still); }) { IsBackground = true }.Start();
            Application.Run();
            ende = true; Stoppen(); lauf.Join(8000);
            symbol.Visible = false; symbol.Dispose(); mutex.ReleaseMutex();
        }
        return 0;
    }

    static ContextMenuStrip Menue()
    {
        var m = new ContextMenuStrip();
        m.Items.Add("Studio öffnen", null, delegate { Oeffnen(Adresse("/studio")); }).Font = new Font(m.Font, FontStyle.Bold);
        m.Items.Add("Steuerung öffnen", null, delegate { Oeffnen(Adresse("/aktion")); });
        m.Items.Add("Adresse fürs Tablet …", null, delegate { TabletAdresse(); });
        m.Items.Add(new ToolStripSeparator());
        var auto = new ToolStripMenuItem("Mit Windows starten") { CheckOnClick = true };
        auto.Click += delegate { Autostart(auto.Checked); };
        m.Items.Add(auto);
        m.Items.Add("Ordner mit Einstellungen", null, delegate { Directory.CreateDirectory(Basis); Oeffnen(Basis); });
        m.Items.Add("Neu starten", null, delegate { if (Sicher("Micha’s Live Studio neu starten?")) { neu = true; Stoppen(); } });
        m.Items.Add(new ToolStripSeparator());
        m.Items.Add("Beenden", null, delegate { if (Sicher("Micha’s Live Studio beenden?")) Application.Exit(); });
        m.Opening += delegate { using (var k = Registry.CurrentUser.OpenSubKey(RUN)) auto.Checked = k != null && k.GetValue("Live-Studio") != null; };
        return m;
    }
    static bool Sicher(string frage)
    {
        return MessageBox.Show(frage + "\n\nLäuft gerade ein Stream, verschwinden Animationen und Hintergrund so lange aus dem Bild.", "Micha’s Live Studio", MessageBoxButtons.OKCancel, MessageBoxIcon.Question) == DialogResult.OK;
    }
    static void Autostart(bool an)
    {
        using (var k = Registry.CurrentUser.CreateSubKey(RUN)) { if (an) k.SetValue("Live-Studio", "\"" + Exe + "\" --autostart"); else k.DeleteValue("Live-Studio", false); }
    }
    static void TabletAdresse()
    {
        string ip = "";
        foreach (var n in NetworkInterface.GetAllNetworkInterfaces())
        {
            if (n.OperationalStatus != OperationalStatus.Up || n.NetworkInterfaceType == NetworkInterfaceType.Loopback) continue;
            var p = n.GetIPProperties(); if (p.GatewayAddresses.Count == 0) continue;
            foreach (var a in p.UnicastAddresses) if (a.Address.AddressFamily == AddressFamily.InterNetwork) ip += "http://" + a.Address + ":" + PORT + "/aktion\n";
        }
        MessageBox.Show(ip == "" ? "Kein Netzwerk gefunden." : "Auf dem Tablet oder Handy im selben Netzwerk im Browser öffnen:\n\n" + ip + "\nKlappt es nicht, blockiert meist die Windows-Firewall: Setup noch einmal ausführen und „Zugriff vom Tablet“ anhaken.", "Micha’s Live Studio");
    }

    static bool Erreichbar()
    {
        try { using (var c = new TcpClient()) { var r = c.BeginConnect(IPAddress.Loopback, PORT, null, null); if (!r.AsyncWaitHandle.WaitOne(500)) return false; c.EndConnect(r); return true; } } catch { return false; }
    }
    static void ErsteSeite(bool still)
    {
        for (int i = 0; i < 240 && !ende; i++)
        {
            Thread.Sleep(500);
            if (!Erreichbar()) continue;
            if (!still) Oeffnen(Adresse("/studio"));
            else if (File.Exists(Path.Combine(Basis, "einrichtung.txt"))) Hinweis("Bitte hier klicken und die Einrichtung abschließen.", ToolTipIcon.Info);
            return;
        }
    }

    static void Stoppen()
    {
        Process p = prozess; if (p == null) return;
        try { p.StandardInput.Close(); } catch { }   // der Server beendet sich, sobald seine Eingabe endet
        try { if (!p.WaitForExit(5000)) p.Kill(); } catch { }
    }
    static void Zurueck(string build)
    {
        string alt = Lies("vorher.txt"); Weg("probe.txt");
        if (alt == "" || alt == build || !File.Exists(Path.Combine(Programm, "versionen", alt, "app", "windows-start.mjs"))) { Log("Keine vorige Fassung vorhanden"); return; }
        File.AppendAllText(Datei("gesperrt.txt"), build + "\n"); Schreib("aktuell.txt", alt);
        Log("Fassung " + build + " startet nicht – zurück auf " + alt);
        Hinweis("Das Update ließ sich auf diesem PC nicht starten. Es läuft wieder die vorige Version.", ToolTipIcon.Warning);
    }

    static void Betrieb()
    {
        int abstuerze = 0; bool gemeldet = false;
        while (!ende)
        {
            string build = Lies("aktuell.txt"), ordner = Path.Combine(Programm, "versionen", build);
            if (build == "" || !File.Exists(Path.Combine(ordner, "app", "windows-start.mjs")))
            {
                Log("Fassung „" + build + "“ fehlt"); Zurueck(build);
                if (Lies("aktuell.txt") == build) { Hinweis("Programmdateien fehlen. Bitte das Setup noch einmal ausführen.", ToolTipIcon.Error); Warten(60); }
                continue;
            }
            bool probe = Lies("probe.txt") == build; int code; DateTime start = DateTime.UtcNow;
            try
            {
                var i = new ProcessStartInfo(Path.Combine(ordner, "node", "node.exe"), "\"" + Path.Combine(ordner, "app", "windows-start.mjs") + "\"")
                { UseShellExecute = false, CreateNoWindow = true, WorkingDirectory = ordner, RedirectStandardInput = true, RedirectStandardOutput = true, RedirectStandardError = true, StandardOutputEncoding = Encoding.UTF8, StandardErrorEncoding = Encoding.UTF8 };
                i.EnvironmentVariables["LS_PROGRAMM"] = Programm; i.EnvironmentVariables["LS_BASIS"] = Basis; i.EnvironmentVariables["LS_STDIN"] = "1"; i.EnvironmentVariables["PORT"] = PORT.ToString();
                i.EnvironmentVariables.Remove("NODE_OPTIONS");
                var p = new Process { StartInfo = i };
                p.OutputDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log(e.Data); };
                p.ErrorDataReceived += delegate(object s, DataReceivedEventArgs e) { if (e.Data != null) Log("! " + e.Data); };
                Log("Start Fassung " + build + (probe ? " (Probe)" : ""));
                p.Start(); prozess = p; p.BeginOutputReadLine(); p.BeginErrorReadLine();
                bool abgebrochen = false;
                while (!p.WaitForExit(1000))
                    if (probe && Lies("probe.txt") != build) probe = false;   // Server hat sich als gesund gemeldet
                    else if (probe && (DateTime.UtcNow - start).TotalSeconds > PROBE_SEKUNDEN) { abgebrochen = true; p.Kill(); p.WaitForExit(); break; }
                code = abgebrochen ? -1 : p.ExitCode; prozess = null; p.Dispose();
            }
            catch (Exception e) { Log("Start fehlgeschlagen: " + e.Message); code = -2; prozess = null; }
            if (ende) return;
            probe = probe && Lies("probe.txt") == build;
            if (neu) { neu = false; continue; }
            if (code == NEUSTART || code == UMSCHALTEN) { if ((DateTime.UtcNow - start).TotalSeconds < 3) Warten(2); continue; }
            Log("Server beendet mit " + code);
            if (code == BELEGT)
            {
                if (!gemeldet) Hinweis("Port " + PORT + " ist von einem anderen Programm belegt. Live-Studio versucht es weiter.", ToolTipIcon.Warning);
                gemeldet = true; Warten(10); continue;
            }
            abstuerze = (DateTime.UtcNow - start).TotalMinutes > 10 ? 1 : abstuerze + 1;
            if (probe && (code == -1 || abstuerze >= 2)) { Zurueck(build); abstuerze = 0; continue; }
            if (abstuerze == 5) Hinweis("Micha’s Live Studio stürzt immer wieder ab. Das Protokoll liegt im Ordner mit den Einstellungen.", ToolTipIcon.Error);
            Warten(Math.Min(60, 2 * abstuerze));
        }
    }
    static void Warten(int sekunden) { for (int i = 0; i < sekunden * 4 && !ende && !neu; i++) Thread.Sleep(250); }
}
