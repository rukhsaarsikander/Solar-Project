import { useEffect, useState } from 'react';
import api from '../servicess/api';
import { SelectField } from './FormFields';

const COUNTRY_OPTIONS = [
    { id: 'Pakistan', name: 'Pakistan' },
    { id: 'United States', name: 'United States' },
    { id: 'United Kingdom', name: 'United Kingdom' },
    { id: 'Canada', name: 'Canada' },
    { id: 'Australia', name: 'Australia' },
    { id: 'United Arab Emirates', name: 'United Arab Emirates' },
    { id: 'Saudi Arabia', name: 'Saudi Arabia' },
    { id: 'Other', name: 'Other' },
];

export default function LocationFields({ form, onChange, errors = {}, countryRequired = true }) {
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

    return (
        <div className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
            <SelectField
                label="Country"
                name="country"
                value={form.country}
                onChange={onChange}
                errors={errors}
                required={countryRequired}
                options={COUNTRY_OPTIONS}
            />
            {form.country === 'Pakistan' && (
                <>
                    <SelectField
                        label="Province"
                        name="province_id"
                        value={form.province_id}
                        onChange={onChange}
                        errors={errors}
                        options={provinces}
                        required
                    />
                    <SelectField
                        label="Division"
                        name="division_id"
                        value={form.division_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeDivisions}
                        required
                        disabled={!form.province_id}
                    />
                    <SelectField
                        label="District"
                        name="district_id"
                        value={form.district_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeDistricts}
                        required
                        disabled={!form.division_id}
                    />
                    <SelectField
                        label="Tehsil"
                        name="tehsil_id"
                        value={form.tehsil_id}
                        onChange={onChange}
                        errors={errors}
                        options={activeTehsils}
                        required
                        disabled={!form.district_id}
                    />
                </>
            )}
        </div>
    );
}
