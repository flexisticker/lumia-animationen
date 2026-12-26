# Live-Studio (MichaModus / 3dbymicha): Verwaltung, Tablet-Steuerung, Browserquellen, Lumia-Anbindung
# Kostenlose deutsche Stimme (Piper „Thorsten“, Datensatz CC0) + Sprach-Bibliothek sherpa-onnx (Apache-2.0, enthält eSpeak NG GPL-3.0) – feste Versionen, geprüft per SHA-256
FROM node:22-alpine AS stimme
WORKDIR /stimme
RUN wget -q -O m.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-de_DE-thorsten-medium.tar.bz2 \
 && echo "50487d9c95fdf2191f31d2588569381063ba1591dcd4c7d4bdd30f12b2191714  m.tar.bz2" | sha256sum -c - \
 && tar xjf m.tar.bz2 && mv vits-piper-de_DE-thorsten-medium modell && rm m.tar.bz2
COPY app/stimme/package.json app/stimme/package-lock.json app/stimme/arbeiter.cjs ./
RUN npm ci --ignore-scripts --omit=dev

FROM node:22-alpine
WORKDIR /app
# alle Programmdateien, nicht einzeln – eine vergessene Datei hieße: Container startet nicht
COPY app/*.mjs ./
COPY --from=stimme /stimme ./stimme
COPY app/public ./public
COPY medien ./medien
ENV PORT=8080 DATA_DIR=/data MEDIA_DIR=/app/medien NODE_ENV=production
# Probestart: startet das Programm nicht, bricht der Bau ab und das alte Image bleibt
RUN DATA_DIR=/tmp/probe PORT=8099 node server.mjs & p=$!; n=0; \
 until wget -q -O /dev/null http://127.0.0.1:8099/api/settings; do n=$((n+1)); [ $n -lt 60 ] && kill -0 $p || exit 1; sleep 1; done; \
 kill $p; rm -rf /tmp/probe
VOLUME /data
EXPOSE 8080
CMD ["node", "server.mjs"]
LABEL org.opencontainers.image.source="https://github.com/flexisticker/lumia-animationen" \
      org.opencontainers.image.description="Live-Studio für TikTok-Lives: Animationen, Tablet-Steuerung, Browserquellen"
