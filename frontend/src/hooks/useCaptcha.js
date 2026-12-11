import { useCallback, useEffect, useState } from 'react';
import api from '../servicess/api';

export function useCaptcha() {
    const [captchaImg, setCaptchaImg] = useState('');
    const [captchaKey, setCaptchaKey] = useState('');
    const [captchaValue, setCaptchaValue] = useState('');
    const [captchaLoading, setCaptchaLoading] = useState(false);

    const refreshCaptcha = useCallback(async () => {
        setCaptchaLoading(true);
        try {
            const response = await api.get('/api/captcha');
            setCaptchaImg(response.data.img);
            setCaptchaKey(response.data.key);
            setCaptchaValue('');
        } catch (error) {
            console.error('Failed to load CAPTCHA:', error);
        } finally {
            setCaptchaLoading(false);
        }
    }, []);

    useEffect(() => {
        let active = true;
        api.get('/api/captcha')
            .then((response) => {
                if (active) {
                    setCaptchaImg(response.data.img);
                    setCaptchaKey(response.data.key);
                }
            })
            .catch((error) => console.error('Failed to load CAPTCHA:', error));

        return () => {
            active = false;
        };
    }, []);

    return {
        captchaImg,
        captchaKey,
        captchaValue,
        setCaptchaValue,
        captchaLoading,
        refreshCaptcha,
    };
}
