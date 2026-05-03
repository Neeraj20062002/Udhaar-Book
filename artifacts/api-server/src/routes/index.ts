import { Router, type IRouter } from "express";
import healthRouter from "./health";
import personsRouter from "./persons";
import transactionsRouter from "./transactions";
import dashboardRouter from "./dashboard";
import pdfRouter from "./pdf";
import remindersRouter from "./reminders";

const router: IRouter = Router();

router.use(healthRouter);
router.use(personsRouter);
router.use(transactionsRouter);
router.use(dashboardRouter);
router.use(pdfRouter);
router.use(remindersRouter);

export default router;
