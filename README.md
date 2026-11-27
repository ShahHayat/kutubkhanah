# Kutub Khanah · کتب خانہ

Kutub Khanah is an online bookshop for Urdu books. It starts with poetry and prose, and over time it will grow into a home for everything about the history, culture and achievements of Hindustani Muslims: shelf by shelf.

The storefront is a dark, ink-and-gold reading room with a parchment "day" theme, generated cloth book covers, a 3D orbit of the catalog and a hardcover you can turn with your mouse. Behind it sits a set of Spring Boot microservices: a catalog, an order service, a notification service and an API gateway, secured with Keycloak and wired together with RabbitMQ.

## Architecture

```mermaid
flowchart LR
    Browser((Browser)) --> Webapp[kutubkhanah-webapp<br/>Thymeleaf · Alpine.js · Three.js]
    Webapp --> Gateway[api-gateway<br/>Spring Cloud Gateway]
    Webapp -. OAuth2 login .-> Keycloak[(Keycloak)]
    Gateway --> Catalog[backend-catalog-service]
    Gateway --> Orders[backend-order-service]
    Orders -. validates token .-> Keycloak
    Orders -- looks up books --> Catalog
    Catalog --> CatalogDB[(PostgreSQL)]
    Orders --> OrdersDB[(PostgreSQL)]
    Orders -- order events --> MQ{{RabbitMQ}}
    MQ --> Notifications[backend-notification-service]
    Notifications --> NotifDB[(PostgreSQL)]
    Notifications -- email --> Mail[(SMTP / Mailhog)]
```

## Modules

- **kutubkhanah-webapp**: the customer-facing storefront. Customers browse the catalog, keep a cart, sign in with Keycloak, place orders and follow them from New to Delivered. Runs on http://localhost:8080 and talks to the backend through the API gateway.

    **Tech:** Spring Boot, Spring Security OAuth2 (Keycloak), Thymeleaf, Alpine.js, Three.js

- **api-gateway**: the single entry point to the backend services, with aggregated Swagger documentation.

    **Tech:** Spring Boot, Spring Cloud Gateway

- **backend-catalog-service**: REST API for the catalog of books.

    **Tech:** Spring Boot, Spring Data JPA, Flyway, PostgreSQL

- **backend-order-service**: REST API for placing and tracking orders. Validates each order against the catalog, publishes order events to RabbitMQ, and moves orders through their lifecycle with a scheduled, ShedLock-guarded job.

    **Tech:** Spring Boot, Spring Data JPA, Flyway, PostgreSQL, RabbitMQ, Resilience4j, ShedLock

- **backend-notification-service**: listens to order events and emails the customer at every status change.

    **Tech:** Spring Boot, RabbitMQ, Spring Mail

## Highlights

- OAuth2 / OpenID Connect security with Keycloak, both for the storefront login and for the backend APIs
- Event-driven, asynchronous communication between services over RabbitMQ
- Resilience with Resilience4j (circuit breaker, retry) on cross-service calls
- Declarative HTTP clients with `RestClient` and HTTP interfaces
- Distributed job locking with ShedLock
- Aggregated OpenAPI documentation at the gateway
- Local development with Docker Compose and Testcontainers
- Tests with JUnit, RestAssured, Testcontainers, Awaitility and WireMock
- Monitoring and observability with Grafana, Prometheus, Loki and Tempo

## Tech Stack & Versions

| Software                        | Version                    |
| ------------------------------- | -------------------------- |
| Java                            | 21 (GraalVM CE 21.0.2)     |
| Maven                           | 3.9.16 (via Maven Wrapper) |
| Spring Boot                     | 4.1.2                      |
| Spring Cloud                    | 2025.1.4                   |
| Spring Framework                | 7.0.10                     |
| Spring Data JPA                 | 4.1.2                      |
| Hibernate ORM                   | 7.4.13                     |
| Flyway                          | 12.4.0                     |
| PostgreSQL                      | 18.1                       |
| RabbitMQ                        | 4.2.3                      |
| Resilience4j                    | 2.3.0                      |
| springdoc-openapi               | 3.1.1                      |
| Testcontainers                  | 2.0.5                      |
| JUnit Jupiter                   | 6.0.3                      |
| RestAssured                     | 6.1.0                      |
| AssertJ                         | 3.27.7                     |
| Spotless (Palantir Java Format) | 3.10.4 (2.102.0)           |

## Local Development Setup

- Install Java 21. [SDKMAN](https://sdkman.io/) makes it easy to manage Java versions.
- Install [Docker Desktop](https://www.docker.com/products/docker-desktop/)
- Install [IntelliJ IDEA](https://www.jetbrains.com/idea) or any IDE you like
- Install the [Taskfile](https://taskfile.dev/) utility
- Install [Postman](https://www.postman.com/) or any REST client

The project contains a `.sdkmanrc` file, so SDKMAN can install the exact Java and Maven versions for you:

```shell
$ curl -s "https://get.sdkman.io" | bash
$ source "$HOME/.sdkman/bin/sdkman-init.sh"
$ cd kutubkhanah
$ sdk env install    # installs java 21.0.2-graalce and maven 3.9.16
$ brew install go-task
(or)
$ go install github.com/go-task/task/v3/cmd/task@latest
```

Verify the prerequisites

```shell
$ java -version
$ docker info
$ docker compose version
$ task --version
```

### How to run the application locally?

```shell
# Clone the repository:
$ git clone https://github.com/shahhayat/kutubkhanah.git
$ cd kutubkhanah
```

#### Option 1: Start the infra components using Docker Compose and run the services from the IDE

1. **Start the infra (PostgreSQL, RabbitMQ, Keycloak, Mailhog):** `$ task start_infra`

2. **Start the services:**
   Run the main entrypoint classes of each module from your IDE (`BackendCatalogServiceApplication`, `BackendOrderServiceApplication`, `BackendNotificationServiceApplication`, `ApiGatewayApplication`, `KutubkhanahWebappApplication`).

3. **Open the storefront** at http://localhost:8080

- Catalog Service PostgreSQL DB: `jdbc:postgresql://localhost:15432/kutubkhanah` with credentials `postgres/postgres`
- Order Service PostgreSQL DB: `jdbc:postgresql://localhost:25432/kutubkhanah` with credentials `postgres/postgres`
- Notification Service PostgreSQL DB: `jdbc:postgresql://localhost:35432/kutubkhanah` with credentials `postgres/postgres`
- RabbitMQ: http://localhost:15672 with credentials `guest/guest`
- Keycloak: http://localhost:9191 with credentials `admin/admin1234`
- Mailhog (outgoing email): http://localhost:8025

#### Option 2: Working on individual microservices

Each microservice has a Testcontainers based configuration to start the services it needs, such as PostgreSQL and RabbitMQ, automatically.

You can start a service by running its Test main entrypoint class from your IDE, for example `TestBackendCatalogServiceApplication` or `TestBackendOrderServiceApplication`.

#### Option 3: Run all the infra components and applications using Docker Compose

1. **Build the images and start everything:** `$ task start`

2. **Open the storefront** at http://localhost:8080

3. **Stop all:** `$ task stop`

Because the browser is sent to Keycloak at `http://keycloak:9191` when signing in from the Docker setup, add this line to your hosts file: `127.0.0.1 keycloak`

### Useful URLs

- Storefront: http://localhost:8080
- API Gateway Swagger UI: http://localhost:8989/swagger-ui.html
- Catalog API: http://localhost:8081/api/product
- Orders API: http://localhost:8082/api/order
- Actuator (each service): `/actuator`

### Run the tests

Docker must be running, because the tests use Testcontainers.

```shell
$ task test
```

### Monitoring

`$ task start_monitoring` brings up Grafana, Prometheus, Loki and Tempo. Grafana runs on http://localhost:3000.

## License

Released under the [Apache License 2.0](LICENSE).
