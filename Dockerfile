# Report editor: a modified version of ONLYOFFICE Docs Community Edition.
# Small patches on one fixed official version, not a fork. NOTICE.md says what is changed.
#
#   docker build -t clinic-report-editor:10.0.0.1-1 .
#
# To move to a new ONLYOFFICE version, change these three together, rebuild and test. OO_BUILD is the
# build number the image reports in Help > About ("Version 10.0.0.169"), and the tag of its source.
ARG OO_VERSION=10.0.0
ARG OO_BUILD=169
ARG OO_IMAGE=onlyoffice/documentserver:10.0.0.1

# 1. The word editor, put together again from ONLYOFFICE's open source with our one extra file.
FROM python:3.13-alpine AS word-editor
ARG OO_VERSION
ARG OO_BUILD
RUN apk add --no-cache git gzip
RUN git clone -q --depth 1 --filter=blob:none --sparse --branch v${OO_VERSION}.${OO_BUILD} \
      https://github.com/ONLYOFFICE/sdkjs.git /sdkjs \
 && cd /sdkjs && git sparse-checkout set word common build configs vendor cell slide pdf visio
COPY add-file.py /add-file.py
COPY patches/check-marks.js patches/keep-typing.js patches/black-text.js patches/keep-writer.js patches/locked-parts.js patches/real-deletions.js patches/own-parts.js /sdkjs/word/
COPY patches/both-here.js /sdkjs/common/
RUN for f in check-marks keep-typing black-text keep-writer locked-parts real-deletions own-parts; do python /add-file.py /sdkjs/configs/word.json word/$f.js; done \
 && python /add-file.py /sdkjs/configs/word.json common/both-here.js after common/docscoapi.js \
 && cd /sdkjs && PRODUCT_VERSION=${OO_VERSION} BUILD_NUMBER=${OO_BUILD} python build/build.py --product word \
 && cd deploy/sdkjs/word && gzip -k9 sdk-all.js sdk-all-min.js

# 2. The official image with that word editor, a cleaner toolbar and the notices the licence asks for.
FROM ${OO_IMAGE}
LABEL org.opencontainers.image.title="Report editor" \
      org.opencontainers.image.description="A modified version of ONLYOFFICE Docs Community Edition by Ascensio System SIA" \
      org.opencontainers.image.licenses="AGPL-3.0-only"
ENV OO=/var/www/onlyoffice/documentserver
COPY --from=word-editor --chown=ds:ds --chmod=444 /sdkjs/deploy/sdkjs/word/ ${OO}/sdkjs/word/
COPY --chown=ds:ds --chmod=444 patches/clean-toolbar.css ${OO}/web-apps/apps/documenteditor/main/resources/css/clean-toolbar.css
COPY --chown=ds:ds --chmod=444 patches/notice.js patches/tips.js ${OO}/web-apps/apps/documenteditor/main/
# What is needed to build this version again, offered to everyone who uses it (AGPL section 13).
COPY --chown=ds:ds --chmod=444 source-page/index.html LICENSE.txt NOTICE.md README.md Dockerfile add-file.py set-words.py ${OO}/web-apps/modified-source/
COPY --chown=ds:ds --chmod=444 patches/ ${OO}/web-apps/modified-source/patches/
COPY --chown=ds:ds --chmod=444 fonts/ ${OO}/web-apps/modified-source/fonts/
RUN set -e; chmod 555 ${OO}/web-apps/modified-source ${OO}/web-apps/modified-source/patches \
      ${OO}/web-apps/modified-source/fonts ${OO}/web-apps/modified-source/fonts/urbanist; \
    cd ${OO}/web-apps/apps/documenteditor/main; \
    sed -i -e 's#<title>[^<]*</title>#<title>Report editor</title>#' \
      -e 's#</head>#<link rel="stylesheet" href="resources/css/clean-toolbar.css"><script defer src="notice.js"></script><script defer src="tips.js"></script></head>#' index.html; \
    grep -q '<title>Report editor</title>' index.html; grep -q clean-toolbar.css index.html; grep -q notice.js index.html; grep -q tips.js index.html; \
    grep -q MarkCheckedWords ${OO}/sdkjs/word/sdk-all.js; grep -q keptTyping ${OO}/sdkjs/word/sdk-all.js; \
    grep -q asOrdinaryText ${OO}/sdkjs/word/sdk-all.js; grep -q asc_onReportEditorLockedPart ${OO}/sdkjs/word/sdk-all.js; grep -q whileRemoving ${OO}/sdkjs/word/sdk-all.js; grep -q SetOwnParts ${OO}/sdkjs/word/sdk-all.js; \
    grep -q bothHere ${OO}/sdkjs/word/sdk-all-min.js; \
    chmod u+w locale/en.json; python3 ${OO}/web-apps/modified-source/set-words.py locale/en.json ${OO}/web-apps/modified-source/patches/words-en.json; chmod 444 locale/en.json

# The free fonts the clinic's Word templates use that the official image hasn't got, so their documents
# show and print in them: Urbanist (SIL Open Font License 1.1, the four styles from its authors' release
# 1.330, with its licence, in fonts/urbanist) and Roboto (Apache License 2.0, Ubuntu's own package, which
# brings its licence). Step 3 below finds both among the system's fonts.
COPY --chmod=444 fonts/urbanist/ /usr/share/fonts/truetype/urbanist/
RUN set -e; chmod 555 /usr/share/fonts/truetype/urbanist; \
    apt-get update; apt-get install -y --no-install-recommends fonts-roboto-unhinted; rm -rf /var/lib/apt/lists/*; \
    test -f /usr/share/fonts/truetype/urbanist/Urbanist-Regular.ttf; find /usr/share/fonts -name Roboto-Regular.ttf | grep -q .

# 3. The fonts, themes and script caches made now, not at every start. ONLYOFFICE's start script makes them and
# then restarts its service, about 90 seconds in, and whatever was typed before that was lost. With custom fonts
# mounted at start, set GENERATE_FONTS=true to make them again.
# The compressed twins nginx serves are made here too, as ONLYOFFICE's documentserver-static-gzip does at start.
RUN set -e; documentserver-generate-allfonts.sh true; cd ${OO}; \
    find ./sdkjs ./web-apps ./sdkjs-plugins ./dictionaries -type f \( -name "*.js" -o -name "*.json" -o -name "*.htm" \
      -o -name "*.html" -o -name "*.css" -o -name "*.bin" -o -name "*.wasm" -o -name "*.dic" -o -name "*.aff" -o -name "*.svg" \) \
      -exec gzip -kf9 {} + ; \
    find ./fonts -type f ! -name "*.*" -exec gzip -kf9 {} +
ENV GENERATE_FONTS=false
