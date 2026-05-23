import "reflect-metadata";
import express from "express";
import { AppDataSource } from "./data-source";
import { createAnalysisRouter } from "./routes/analysisRoutes";
import { createWorkflowRouter } from "./routes/workflowRoutes";
import defaultRoute from "./routes/defaultRoute";
import { taskWorker } from "./workers/taskWorker";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFoundHandler";
import { config } from "./config/env";

/**
 * Application bootstrap.
 *
 * Order matters:
 *  1. JSON body parser
 *  2. Domain routers (analysis, workflow)
 *  3. Default route (README rendering at `/`)
 *  4. notFoundHandler — converts unmatched URLs into NotFoundError
 *  5. errorHandler   — must be registered last so it catches everything
 */
async function bootstrap(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.use("/analysis", createAnalysisRouter(AppDataSource));
  app.use("/workflow", createWorkflowRouter(AppDataSource));
  app.use("/", defaultRoute);

  app.use(notFoundHandler);
  app.use(errorHandler);

  await AppDataSource.initialize();

  void taskWorker(AppDataSource);

  app.listen(config.port, () => {
    console.log(`Server is running at http://localhost:${config.port}`);
  });
}

bootstrap().catch((error: unknown) => {
  console.error("Fatal bootstrap error:", error);
  process.exit(1);
});
