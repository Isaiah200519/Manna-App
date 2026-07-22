import { getMessaging, initFirebase } from './firebase-config.js';

let installPrompt = null;
let installButton = null;
let serviceWorkerPromise = null;
let installHandlerBound = false;
let notificationPermissionPromise = null;
let foregroundHandlerBound = false;

if (typeof window !== 'undefined') {
    window.MANNA_VAPID_KEY = window.MANNA_VAPID_KEY || 'BN6kWSeKKtCvZaqFhb_F5UVtQ97DyMBI_qdLr4eekvKtQ3Zp3L-EvVO9hoIJBpHsZZuR1jvovyNd5I7JnHkt-JU';
}

function resolveToast() {
    if (typeof window === 'undefined') return null;
    if (typeof window.createToast === 'function') {
        return window.createToast;
    }
    return null;
}

function ensureInstallButton() {
    if (!document || installButton) return installButton;

    installButton = document.getElementById('installAppBtn');
    if (installButton) return installButton;

    installButton = document.createElement('button');
    installButton.id = 'installAppBtn';
    installButton.type = 'button';
    installButton.className = 'ghost-btn';
    installButton.textContent = '📲 Install MANNA';
    installButton.style.position = 'fixed';
    installButton.style.right = '16px';
    installButton.style.bottom = '16px';
    installButton.style.zIndex = '3000';
    installButton.style.display = 'none';
    installButton.addEventListener('click', async () => {
        if (!installPrompt) return;
        installPrompt.prompt();
        const choice = await installPrompt.userChoice;
        if (choice.outcome === 'accepted') {
            installPrompt = null;
        }
        if (installButton) {
            installButton.style.display = 'none';
        }
    });

    document.body.appendChild(installButton);
    return installButton;
}

function setInstallButtonVisible(visible) {
    const button = ensureInstallButton();
    if (!button) return;
    button.style.display = visible ? 'inline-flex' : 'none';
}

function bindInstallPromptListener() {
    if (installHandlerBound || typeof window === 'undefined') return;
    installHandlerBound = true;
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        installPrompt = event;
        setInstallButtonVisible(true);
    });
}

export async function registerPwaSupport(options = {}) {
    const { auth, firestore, user, createToast } = options;

    if (typeof window === 'undefined' || typeof document === 'undefined') {
        return false;
    }

    ensureInstallButton();
    bindInstallPromptListener();

    if ('serviceWorker' in navigator && !serviceWorkerPromise) {
        serviceWorkerPromise = navigator.serviceWorker.register('./sw.js').then((registration) => {
            console.info('[MANNA] Service worker registered', registration);
            return registration;
        }).catch((error) => {
            console.warn('[MANNA] Service worker registration failed', error);
            return null;
        });
    }

    if (user || auth?.currentUser) {
        await requestNotificationPermission({ auth, firestore, user: user || auth.currentUser, createToast: createToast || resolveToast() });
    }

    return true;
}

export async function requestNotificationPermission(options = {}) {
    const { auth, firestore, user, createToast } = options;
    const toast = createToast || resolveToast();

    if (typeof window === 'undefined' || typeof Notification === 'undefined') {
        return false;
    }

    const currentUser = user || auth?.currentUser;
    const messagingInstance = getMessaging();

    if (!currentUser || !messagingInstance) {
        return false;
    }

    if (Notification.permission === 'denied') {
        if (toast) {
            toast('Notifications are blocked in this browser. You can enable them in settings.', 'warning');
        }
        return false;
    }

    if (notificationPermissionPromise) {
        return notificationPermissionPromise;
    }

    notificationPermissionPromise = (async () => {
        let permission = Notification.permission;
        if (permission === 'default') {
            permission = await Notification.requestPermission();
        }

        if (permission !== 'granted') {
            return false;
        }

        const vapidKey = window.MANNA_VAPID_KEY || '';
        let token = '';

        try {
            token = await messagingInstance.getToken({ vapidKey: vapidKey || undefined });
        } catch (error) {
            console.warn('[MANNA] Unable to fetch FCM token', error);
            if (toast) {
                toast('Push notifications are not available right now.', 'info');
            }
            return false;
        }

        if (token && firestore && currentUser.uid) {
            try {
                await firestore.collection('users').doc(currentUser.uid).set({
                    fcmToken: token,
                    lastUpdated: new Date()
                }, { merge: true });
                console.info('[MANNA] FCM token stored successfully');
            } catch (error) {
                console.warn('[MANNA] Unable to save FCM token', error);
            }
        }

        if (!foregroundHandlerBound && messagingInstance?.onMessage) {
            foregroundHandlerBound = true;
            messagingInstance.onMessage((payload) => {
                const title = payload?.notification?.title || payload?.data?.title || 'MANNA update';
                const body = payload?.notification?.body || payload?.data?.body || 'You have a new update.';
                if (toast) {
                    toast(`${title}: ${body}`, 'info');
                }
            });
        }

        if (toast) {
            toast('Push notifications are enabled for MANNA.', 'success');
        }
        return true;
    })();

    try {
        return await notificationPermissionPromise;
    } finally {
        notificationPermissionPromise = null;
    }
}
