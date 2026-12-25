import { useEffect, useRef, useState } from 'react';

const GSI_SCRIPT_ID = 'google-identity-services';
const GSI_SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

export default function GoogleSignInButton({
  onCredential,
  onError,
  disabled = false,
  text = 'signin_with',
}) {
  const containerRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [scriptError, setScriptError] = useState(false);

  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  useEffect(() => {
    if (!clientId) return undefined;
    let active = true;

    const renderGoogleButton = () => {
      if (!active || !containerRef.current || !window.google?.accounts?.id) return;
      containerRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (response) => {
          if (response?.credential) {
            onCredentialRef.current?.(response.credential);
          } else {
            onErrorRef.current?.('Không nhận được mã xác thực từ Google.');
          }
        },
      });
      window.google.accounts.id.renderButton(containerRef.current, {
        theme: 'outline',
        size: 'large',
        width: containerRef.current.offsetWidth || 360,
        text,
        shape: 'rectangular',
        locale: 'vi',
      });
    };

    if (window.google?.accounts?.id) {
      renderGoogleButton();
      return () => {
        active = false;
      };
    }

    let script = document.getElementById(GSI_SCRIPT_ID);
    const handleLoad = () => renderGoogleButton();
    const handleError = () => {
      if (active) setScriptError(true);
    };

    if (!script) {
      script = document.createElement('script');
      script.id = GSI_SCRIPT_ID;
      script.src = GSI_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', handleError);

    return () => {
      active = false;
      script?.removeEventListener('load', handleLoad);
      script?.removeEventListener('error', handleError);
    };
  }, [clientId, text]);

  if (!clientId) {
    return null;
  }

  return (
    <div className="mt-4">
      <div className="relative my-4 flex items-center">
        <div className="flex-grow border-t border-slate-200" />
        <span className="mx-3 shrink-0 text-xs font-medium text-slate-400">Hoặc tiếp tục với</span>
        <div className="flex-grow border-t border-slate-200" />
      </div>
      {scriptError ? (
        <p className="text-center text-xs text-slate-500">
          Không thể tải nút đăng nhập Google. Vui lòng đăng nhập bằng email.
        </p>
      ) : (
        <div
          ref={containerRef}
          className={`flex min-h-[44px] w-full justify-center ${disabled ? 'pointer-events-none opacity-60' : ''}`}
          aria-label="Đăng nhập bằng Google"
        />
      )}
    </div>
  );
}
