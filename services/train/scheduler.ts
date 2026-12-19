import {
  ConflictException, CreateScheduleCommand, SchedulerClient,
} from "@aws-sdk/client-scheduler";

export type Booker = (tripId: string, at: number) => Promise<void>;

export function scheduleName(tripId: string, at: number) {
  // Same trip and minute -> same name, so a retry cannot book twice
  return `fog-${tripId}-${Math.floor(at / 60_000)}`.slice(0, 64);
}

export function eventBridgeBooker(client = new SchedulerClient({})): Booker {
  return async (tripId, at) => {
    const when = new Date(Math.max(at, Date.now() + 60_000)).toISOString().slice(0, 19);
    try {
      await client.send(new CreateScheduleCommand({
        Name: scheduleName(tripId, at),
        GroupName: process.env.SCHEDULE_GROUP,
        ScheduleExpression: `at(${when})`,
        ScheduleExpressionTimezone: "UTC",
        FlexibleTimeWindow: { Mode: "OFF" },
        ActionAfterCompletion: "DELETE",
        Target: {
          Arn: process.env.POLL_FUNCTION_ARN,
          RoleArn: process.env.SCHEDULER_ROLE_ARN,
          Input: JSON.stringify({ tripId }),
          RetryPolicy: { MaximumRetryAttempts: 3, MaximumEventAgeInSeconds: 300 },
          DeadLetterConfig: { Arn: process.env.DLQ_ARN },
        },
      }));
    } catch (err) {
      if (!(err instanceof ConflictException)) throw err;
    }
  };
}
