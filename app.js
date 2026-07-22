import { setupAuthRouter } from './auth.js';
import { registerPwaSupport } from './pwa.js';

function resolvePanel(role) {
    const map = {
        admin: './admin.html',
        restaurant: './restaurant.html',
        customer: './customer.html',
        delivery_person: './delivery.html'
    };
    return map[role] || './customer.html';
}

if (history.scrollRestoration) {
    history.scrollRestoration = 'manual';
}

window.addEventListener('load', () => {
    window.scrollTo(0, 0);
    window.MANNA_VAPID_KEY = window.MANNA_VAPID_KEY || 'BN6kWSeKKtCvZaqFhb_F5UVtQ97DyMBI_qdLr4eekvKtQ3Zp3L-EvVO9hoIJBpHsZZuR1jvovyNd5I7JnHkt-JU';
});

document.addEventListener('DOMContentLoaded', () => {
    setupAuthRouter({
        onRoleResolved: (role) => {
            window.location.replace(resolvePanel(role));
        }
    });

    if (typeof window !== 'undefined') {
        window.addEventListener('load', () => {
            registerPwaSupport({
                createToast: (message, type) => {
                    if (typeof window.createToast === 'function') {
                        window.createToast(message, type);
                    }
                }
            });
        });
    }
});

window.addEventListener('popstate', () => {
    const currentPath = window.location.pathname.toLowerCase();
    if (currentPath.includes('customer.html') || currentPath.includes('restaurant.html') || currentPath.includes('admin.html') || currentPath.includes('delivery.html')) {
        window.scrollTo(0, 0);
    }
});
