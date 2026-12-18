# Local development only. MinIO community container registries are retired.
FROM golang:1.24.8-alpine3.22 AS build
RUN apk add --no-cache git
RUN CGO_ENABLED=0 go install github.com/minio/minio@7aac2a2c5b7c882e68c1ce017d8256be2feea27f
FROM alpine:3.22.2
RUN apk add --no-cache ca-certificates
COPY --from=build /go/bin/minio /usr/local/bin/minio
ENTRYPOINT ["/usr/local/bin/minio"]
