FROM rust:1-slim-bookworm AS build
WORKDIR /src
COPY Cargo.toml Cargo.lock ./
# The dependencies alone first: they are built again only when they change.
RUN mkdir src && echo 'fn main() {}' > src/main.rs && cargo build --release --locked && rm -r src
COPY src src
COPY pages pages
RUN touch src/main.rs && cargo build --release --locked

FROM debian:bookworm-slim
RUN useradd --uid 10001 --no-create-home staros && install -d -o staros /data
COPY --from=build /src/target/release/staros-server /usr/local/bin/
USER staros
ENV DATA_DIR=/data PORT=8090
VOLUME /data
EXPOSE 8090
HEALTHCHECK --interval=30s --timeout=3s CMD ["staros-server", "--health"]
CMD ["staros-server"]
