import { Notification } from '../model/Notification.js';
import { User } from '../model/User.js';

export async function sendUserNotification({
  recipientId,
  title,
  message,
  type = 'system',
  bookingId = null,
  trackingNumber = null,
}) {
  return Notification.create({
    recipient: recipientId,
    title,
    message,
    type,
    bookingId,
    trackingNumber,
  });
}

export async function notifyAdmins({
  title,
  message,
  type = 'system',
  bookingId = null,
  trackingNumber = null,
}) {
  const admins = await User.find({ role: 'Admin' }).select('_id').lean();
  const results = [];
  for (const admin of admins) {
    const notif = await sendUserNotification({
      recipientId: admin._id,
      title,
      message,
      type,
      bookingId,
      trackingNumber,
    });
    results.push(notif);
  }
  return results;
}
