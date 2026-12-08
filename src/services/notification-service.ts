import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNEL_ID = "attendance-reminders";
const DAILY_REMINDER_ID = "daily-attendance-reminder";

export async function setupNotificationChannel(): Promise<void> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Attendance Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#208AEF",
    });
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  await setupNotificationChannel();

  const currentPermission = await Notifications.getPermissionsAsync();

  if (currentPermission.granted) {
    return true;
  }

  const requestedPermission = await Notifications.requestPermissionsAsync();

  return requestedPermission.granted;
}

export async function sendInstantNotification(
  title: string,
  body: string
): Promise<boolean> {
  try {
    const hasPermission = await requestNotificationPermission();

    if (!hasPermission) return false;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: null,
    });

    return true;
  } catch (error) {
    console.error("Instant notification error:", error);
    return false;
  }
}

export async function scheduleDailyAttendanceReminder(
  hour: number,
  minute: number
): Promise<boolean> {
  try {
    if (
      !Number.isInteger(hour) ||
      !Number.isInteger(minute) ||
      hour < 0 ||
      hour > 23 ||
      minute < 0 ||
      minute > 59
    ) {
      throw new Error("Invalid reminder time.");
    }

    const hasPermission = await requestNotificationPermission();

    if (!hasPermission) return false;

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    const previousReminder = scheduled.find(
      (item) => item.identifier === DAILY_REMINDER_ID
    );

    if (previousReminder) {
      await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID);
    }

    await Notifications.scheduleNotificationAsync({
      identifier: DAILY_REMINDER_ID,
      content: {
        title: "Attendance Reminder",
        body: "Please remember to mark today's student attendance.",
        sound: true,
        data: { screen: "attendance" },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...(Platform.OS === "android" ? { channelId: CHANNEL_ID } : {}),
      },
    });

    return true;
  } catch (error) {
    console.error("Daily reminder error:", error);
    return false;
  }
}

export async function cancelDailyAttendanceReminder(): Promise<void> {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();

    const reminder = scheduled.find(
      (item) => item.identifier === DAILY_REMINDER_ID
    );

    if (reminder) {
      await Notifications.cancelScheduledNotificationAsync(DAILY_REMINDER_ID);
    }
  } catch (error) {
    console.error("Cancel reminder error:", error);
  }
}

export async function isDailyReminderScheduled(): Promise<boolean> {
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();

  return scheduled.some(
    (item) => item.identifier === DAILY_REMINDER_ID
  );
}
