import { useEffect, useState } from 'react';
import api from '../servicess/api';
import { AUTH_COPY } from '../content/authTranslations';
import { useLanguage } from '../context/LanguageContext';
import { SelectField } from './FormFields';

const COUNTRY_OPTIONS = [
    { id: 'Pakistan', name_en: 'Pakistan', name_ur: 'پاکستان' },
    { id: 'United States', name_en: 'United States', name_ur: 'ریاستہائے متحدہ' },
    { id: 'United Kingdom', name_en: 'United Kingdom', name_ur: 'برطانیہ' },
    { id: 'Canada', name_en: 'Canada', name_ur: 'کینیڈا' },
    { id: 'Australia', name_en: 'Australia', name_ur: 'آسٹریلیا' },
    { id: 'United Arab Emirates', name_en: 'United Arab Emirates', name_ur: 'متحدہ عرب امارات' },
    { id: 'Saudi Arabia', name_en: 'Saudi Arabia', name_ur: 'سعودی عرب' },
    { id: 'Other', name_en: 'Other', name_ur: 'دیگر' },
];

export default function LocationFields({ form, onChange, errors = {}, countryRequired = true }) {
    const { language } = useLanguage();
    const copy = AUTH_COPY[language].register;
    const [provinces, setProvinces] = useState([]);
    const [divisions, setDivisions] = useState([]);
    const [districts, setDistricts] = useState([]);
    const [tehsils, setTehsils] = useState([]);

    useEffect(() => {
        let active = true;
        api.get('/api/locations/provinces')
            .then((response) => {
                if (active) setProvinces(response.data);
            })
            .catch((error) => console.error(error));
        return () => {
            active = false;
        };
    }, []);

    useEffect(() => {
        if (!form.province_id) return;
        let active = true;
        api.get('/api/locations/divisions', {
            params: { province_id: form.province_id },
        })
            .then((response) => {
                if (active) setDivisions(response.data);
            })
            .catch((error) => console.error(error));
        return () => {
            active = false;
        };
    }, [form.province_id]);

    useEffect(() => {
        if (!form.division_id) return;
        let active = true;
        api.get('/api/locations/districts', {
            params: { division_id: form.division_id },
        })
            .then((response) => {
                if (active) setDistricts(response.data);
            })
            .catch((error) => console.error(error));
        return () => {
            active = false;
        };
    }, [form.division_id]);

    useEffect(() => {
        if (!form.district_id) return;
        let active = true;
        api.get('/api/locations/tehsils', {
            params: { district_id: form.district_id },
        })
            .then((response) => {
                if (active) setTehsils(response.data);
            })
            .catch((error) => console.error(error));
        return () => {
            active = false;
        };
    }, [form.district_id]);

    const activeDivisions = form.province_id ? divisions : [];
    const activeDistricts = form.division_id ? districts : [];
    const activeTehsils = form.district_id ? tehsils : [];

    const getLocationLabel = (option) => {
        if (language === 'ur') {
            return option?.urdu_name?.trim() ? option.urdu_name : option?.name || '';
        }
        return option?.name || '';
    };

    return (
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
            <SelectField
                label={copy.country}
                name="country"
                value={form.country}
                onChange={onChange}
                errors={errors}
                required={countryRequired}
                options={COUNTRY_OPTIONS}
                optionLabel={language === 'ur' ? 'name_ur' : 'name_en'}
                placeholder={copy.selectCountry}
                language={language}
                variant="solar"
            />
            {form.country === 'Pakistan' && (
                <>
                    <SelectField
                        label={copy.province}
                        name="province_id"
                        value={form.province_id}
                        onChange={onChange}
                        errors={errors}
                        options={provinces}
                        optionLabel={getLocationLabel}
                        required
                        placeholder={copy.selectLocation.replace('{field}', copy.province)}
                        language={language}
                        variant="solar"
                    />
                    <SelectField
                        label={copy.division}
                        name="division_id"
                        value={form.division_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeDivisions}
                        optionLabel={getLocationLabel}
                        required
                        disabled={!form.province_id}
                        placeholder={copy.selectLocation.replace('{field}', copy.division)}
                        language={language}
                        variant="solar"
                    />
                    <SelectField
                        label={copy.district}
                        name="district_id"
                        value={form.district_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeDistricts}
                        optionLabel={getLocationLabel}
                        required
                        disabled={!form.division_id}
                        placeholder={copy.selectLocation.replace('{field}', copy.district)}
                        language={language}
                        variant="solar"
                    />
                    <SelectField
                        label={copy.tehsil}
                        name="tehsil_id"
                        value={form.tehsil_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeTehsils}
                        optionLabel={getLocationLabel}
                        required
                        disabled={!form.district_id}
                        placeholder={copy.selectLocation.replace('{field}', copy.tehsil)}
                        language={language}
                        variant="solar"
                    />
                </>
            )}
        </div>
    );
}
