import { runBrief } from "../lib/pipeline";
import { markScheduleRun } from "../lib/scheduler";

runBrief()
  .then(async (payload) => {
    await markScheduleRun();
    console.log(
      `Collected ${payload.current.dateKey}: ${payload.current.itemTotal} items, analyst=${payload.current.analyst?.used ?? false}`,
    );
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
