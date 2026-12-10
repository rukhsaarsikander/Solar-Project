/**
 * Apply cascading location resets when country/province/division/district changes.
 */
export function applyLocationFieldChange(prev, name, value) {
    const updated = { ...prev, [name]: value };

    if (name === 'country') {
        updated.province_id = '';
        updated.division_id = '';
        updated.district_id = '';
        updated.tehsil_id = '';
    } else if (name === 'province_id') {
        updated.division_id = '';
        updated.district_id = '';
        updated.tehsil_id = '';
    } else if (name === 'division_id') {
        updated.district_id = '';
        updated.tehsil_id = '';
    } else if (name === 'district_id') {
        updated.tehsil_id = '';
    }

    return updated;
}

export function extractApiErrors(error, fallbackMessage) {
    if (error.response?.data?.errors) {
        return {
            fieldErrors: error.response.data.errors,
            bannerMessage: error.response.data.message || '',
        };
    }

    return {
        fieldErrors: {},
        bannerMessage: error.response?.data?.message || fallbackMessage,
    };
}
