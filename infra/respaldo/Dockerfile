FROM postgres:16-alpine
RUN apk add --no-cache rclone tzdata
ENV TZ=America/Guayaquil
COPY respaldar.sh restaurar.sh /usr/local/bin/
RUN chmod +x /usr/local/bin/respaldar.sh /usr/local/bin/restaurar.sh \
 && echo "0 2 * * * /usr/local/bin/respaldar.sh >> /proc/1/fd/1 2>&1" > /etc/crontabs/root
CMD ["crond", "-f", "-l", "8"]
