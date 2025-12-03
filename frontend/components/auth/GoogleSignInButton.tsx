'use client';

import { useEffect, useRef } from 'react';

interface GoogleSignInButtonProps {
onCredential: (idToken: string) => Promise<void> | void;
onError?: (message: string) => void;
disabled?: boolean;
buttonType?: 'signin' | 'signup';
}

const SCRIPT_ID = 'google-identity-services';

export function GoogleSignInButton({
onCredential,
onError,
disabled = false,
buttonType = 'signin',
}: GoogleSignInButtonProps) {
const buttonRef = useRef<HTMLDivElement | null>(null);

useEffect(() => {
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

    if (!clientId) {
    onError?.('GoogleクライアントIDが設定されていません。');
    return;
    }

    if (!buttonRef.current) {
    return;
    }

    const renderButton = () => {
    const google = (window as typeof window & { google?: any }).google;

    if (!google?.accounts?.id) {
        onError?.('Google Identity Services の初期化に失敗しました。');
        return;
    }

    google.accounts.id.initialize({
        client_id: clientId,
        callback: (response: { credential?: string }) => {
        const credential = response?.credential;

        if (!credential) {
            onError?.('GoogleからIDトークンを取得できませんでした。');
            return;
        }

        Promise.resolve(onCredential(credential)).catch(error => {
            console.error('Google credential handler failed:', error);
            onError?.('Googleログイン処理でエラーが発生しました。');
        });
        },
    });

    if (!buttonRef.current) {
        return;
    }

            buttonRef.current.innerHTML = '';

            google.accounts.id.renderButton(buttonRef.current, {
                theme: 'filled_blue',
                size: 'large',
                text: buttonType === 'signup' ? 'signup_with' : 'signin_with',
                width: 320,
                shape: 'rectangular',
            });
    };

    const google = (window as typeof window & { google?: any }).google;

    if (google?.accounts?.id) {
    renderButton();
    return;
    }

    let script = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;

    const handleLoad = () => {
    renderButton();
    };

    if (!script) {
    script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = handleLoad;
    script.onerror = () => {
        onError?.('Google Identity Services の読み込みに失敗しました。');
    };
    document.head.appendChild(script);
    } else {
    script.addEventListener('load', handleLoad, { once: true });
    }

        return () => {
            if (script) {
                script.removeEventListener('load', handleLoad as EventListener);
            }
        };
}, [buttonType, onCredential, onError]);

return (
        <div className="flex justify-center">
            <div
                ref={buttonRef}
                style={{ width: '100%', maxWidth: 360, pointerEvents: disabled ? 'none' : undefined, opacity: disabled ? 0.6 : undefined }}
            />
        </div>
);
}

export default GoogleSignInButton;
