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
COPY app/server.mjs ./server.mjs
COPY app/streamlabs.mjs ./streamlabs.mjs
COPY app/alarme.mjs ./alarme.mjs
COPY app/rad.mjs ./rad.mjs
COPY app/gaeste.mjs ./gaeste.mjs
COPY app/zuschauer.mjs ./zuschauer.mjs
COPY app/mod.mjs ./mod.mjs
COPY app/silvester.mjs ./silvester.mjs
COPY app/startklar.mjs ./startklar.mjs
COPY app/glas.mjs ./glas.mjs
COPY app/lagen.mjs ./lagen.mjs
COPY app/stimme.mjs ./stimme.mjs
COPY app/programm.mjs ./programm.mjs
COPY app/quellen.mjs ./quellen.mjs
COPY app/obs-einrichten.mjs ./obs-einrichten.mjs
COPY --from=stimme /stimme ./stimme
COPY app/public ./public
COPY medien ./medien
ENV PORT=8080 DATA_DIR=/data MEDIA_DIR=/app/medien KANAL=michamodus NODE_ENV=production
VOLUME /data
EXPOSE 8080
CMD ["node", "server.mjs"]
LABEL org.opencontainers.image.source="https://github.com/flexisticker/lumia-animationen" \
      org.opencontainers.image.description="Live-Studio für TikTok-Lives: Animationen, Tablet-Steuerung, Browserquellen"
