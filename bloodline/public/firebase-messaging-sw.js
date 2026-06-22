importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// You will need to replace this config with your actual Firebase config
// Note: We cannot easily use process.env here as it runs in the service worker context.
// Alternatively, inject it during build time or just paste it here once you have it.
const firebaseConfig = {
  apiKey: "AIzaSyDLHJShvDyLFiSjA8FTek0ZazZHPCW8-z8",
  authDomain: "blood-line-c499e.firebaseapp.com",
  projectId: "blood-line-c499e",
  storageBucket: "blood-line-c499e.firebasestorage.app",
  messagingSenderId: "190411302118",
  appId: "1:190411302118:web:4a736e5edd9fb2805c8727",
  measurementId: "G-HSB6F2T930"
};

try {
  if (Object.keys(firebaseConfig).length > 0) {
    firebase.initializeApp(firebaseConfig);
    const messaging = firebase.messaging();

    messaging.onBackgroundMessage((payload) => {
      console.log('[firebase-messaging-sw.js] Received background message ', payload);
      
      const notificationTitle = payload.notification.title;
      const notificationOptions = {
        body: payload.notification.body,
        icon: '/favicon.ico'
      };

      self.registration.showNotification(notificationTitle, notificationOptions);
    });
  }
} catch (err) {
  console.log("Service worker not fully configured yet.", err);
}
