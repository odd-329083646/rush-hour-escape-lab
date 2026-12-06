import { toast as sonnerToast } from "sonner";
import { soundEngine } from "@/audio/soundEngine";

function withNotificationSound<Args extends unknown[], Result>(
  show: (...args: Args) => Result,
): (...args: Args) => Result {
  return (...args) => {
    soundEngine.playNotification();
    return show(...args);
  };
}

export const notificationToast = {
  success: withNotificationSound((...args: Parameters<typeof sonnerToast.success>) =>
    sonnerToast.success(...args),
  ),
  error: withNotificationSound((...args: Parameters<typeof sonnerToast.error>) =>
    sonnerToast.error(...args),
  ),
  errorSilent: (...args: Parameters<typeof sonnerToast.error>) => sonnerToast.error(...args),
};
