import "reflect-metadata";
import express from "express";
import path from "path";
import swaggerUi from "swagger-ui-express";
import { AppDataSource } from "./data-source";
import { createAnalysisRouter } from "./routes/analysisRoutes";
import { createWorkflowRouter } from "./routes/workflowRoutes";
import defaultRoute from "./routes/defaultRoute";
import { taskWorker } from "./workers/taskWorker";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";
import { config } from "./config/env";
import { loadOpenApiDocument } from "./openapi/loadOpenApi";

/**
 * Application bootstrap.
 *
 * Order matters:
 *  1. JSON body parser
 *  2. Swagger UI (`/api-docs`) and raw OpenAPI spec (`/openapi.yaml`)
 *  3. Domain routers (analysis, workflow)
 *  4. Default route (README rendering at `/`)
 *  5. notFoundHandler — converts unmatched URLs into NotFoundError
 *  6. errorHandler   — must be registered last so it catches everything
 */
async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  const openApiDoc = loadOpenApiDocument();
  app.use(
    "/api-docs",
    swaggerUi.serve,
    swaggerUi.setup(openApiDoc, { swaggerOptions: { url: "/openapi.yaml" } })
  );
  app.get("/openapi.yaml", (_req, res) => {
    res
      .type("application/yaml")
      .sendFile(path.join(process.cwd(), "openapi.yaml"));
  });

  app.use("/analysis", createAnalysisRouter(AppDataSource));
  app.use("/workflow", createWorkflowRouter(AppDataSource));
  app.use("/", defaultRoute);

  app.use(notFoundHandler);
  app.use(errorHandler);

  await AppDataSource.initialize();

  void taskWorker(AppDataSource);

  app.listen(config.port, () => {
    console.log(`Server is running at http://localhost:${config.port}`);
    console.log(`API docs: http://localhost:${config.port}/api-docs`);
  });
}

bootstrap().catch((error: unknown) => {
  console.error("Fatal bootstrap error:", error);
  process.exit(1);
});
