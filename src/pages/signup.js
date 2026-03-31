// pages/signup.js
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { createElement as h, useState } from 'react';

const initialFormState = {
    name: '',
    phoneNumber: '',
    location: '',
    bloodGroup: '',
    presentLocation: '',
    occupation: '',
    password: '',
};

const fieldConfigs = [
    { key: 'name', label: 'Full Name', type: 'text', autoComplete: 'name' },
    { key: 'phoneNumber', label: 'Phone Number', type: 'tel', autoComplete: 'tel' },
    { key: 'location', label: 'Permanent Location', type: 'text', autoComplete: 'street-address' },
    { key: 'bloodGroup', label: 'Blood Group', type: 'text' },
    { key: 'presentLocation', label: 'Present Location', type: 'text' },
    { key: 'occupation', label: 'Occupation', type: 'text', autoComplete: 'organization-title' },
    { key: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
];

export default function Signup() {
    const [formData, setFormData] = useState(initialFormState);
    const [error, setError] = useState('');
    const [successMessage, setSuccessMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const router = useRouter();

    const updateField = (field) => (event) => {
        setFormData((current) => ({
            ...current,
            [field]: event.target.value,
        }));
    };

    const handleSignup = async(event) => {
        event.preventDefault();
        setError('');
        setSuccessMessage('');

        const payload = {
            name: formData.name.trim(),
            phoneNumber: formData.phoneNumber.trim(),
            location: formData.location.trim(),
            bloodGroup: formData.bloodGroup.trim(),
            presentLocation: formData.presentLocation.trim(),
            occupation: formData.occupation.trim(),
            password: formData.password.trim(),
        };

        if (Object.values(payload).some((value) => !value)) {
            setError('Please fill in all fields before signing up.');
            return;
        }

        if (payload.password.length < 4) {
            setError('Password must be at least 4 characters long.');
            return;
        }

        setIsSubmitting(true);

        try {
            await axios.post('/api/auth/signup', payload);
            setSuccessMessage('Signup successful. Redirecting to login...');
            setFormData(initialFormState);
            setTimeout(() => {
                router.push('/login');
            }, 700);
        } catch (err) {
            console.error('Signup failed', err);

            let message = 'Signup failed. Please try again.';
            if (err && err.response && err.response.data && err.response.data.message) {
                message = err.response.data.message;
            }

            setError(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const styles = {
        page: {
            minHeight: '100vh',
            background: 'linear-gradient(135deg, #eef2ff 0%, #f8fafc 50%, #fff7ed 100%)',
            fontFamily: 'Arial, sans-serif',
            padding: '28px 16px',
        },
        shell: {
            maxWidth: '1080px',
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
            gap: '20px',
            alignItems: 'stretch',
        },
        heroCard: {
            background: 'linear-gradient(135deg, #1d4ed8, #7c3aed)',
            color: '#fff',
            borderRadius: '24px',
            padding: '28px',
            boxShadow: '0 18px 45px rgba(37, 99, 235, 0.22)',
        },
        heroBadge: {
            display: 'inline-block',
            padding: '6px 12px',
            borderRadius: '999px',
            background: 'rgba(255,255,255,0.16)',
            fontSize: '12px',
            fontWeight: '700',
            letterSpacing: '0.4px',
            marginBottom: '14px',
        },
        heroTitle: {
            margin: '0 0 10px 0',
            fontSize: '30px',
            fontWeight: '800',
            lineHeight: '1.2',
        },
        heroText: {
            margin: '0 0 14px 0',
            fontSize: '15px',
            lineHeight: '1.7',
            color: 'rgba(255,255,255,0.92)',
        },
        bulletList: {
            margin: '18px 0 0 18px',
            padding: 0,
            lineHeight: '1.8',
            color: 'rgba(255,255,255,0.95)',
        },
        formCard: {
            background: '#fff',
            borderRadius: '24px',
            padding: '26px',
            boxShadow: '0 18px 45px rgba(15, 23, 42, 0.08)',
            border: '1px solid #e2e8f0',
        },
        title: {
            fontSize: '28px',
            fontWeight: '800',
            color: '#0f172a',
            margin: '0 0 8px 0',
        },
        subtitle: {
            margin: '0 0 18px 0',
            color: '#475569',
            lineHeight: '1.6',
            fontSize: '14px',
        },
        formGrid: {
            display: 'grid',
            gap: '14px',
        },
        label: {
            display: 'block',
            marginBottom: '6px',
            fontSize: '13px',
            fontWeight: '700',
            color: '#334155',
        },
        input: {
            width: '100%',
            boxSizing: 'border-box',
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px solid #cbd5e1',
            fontSize: '15px',
            outline: 'none',
            background: '#fff',
        },
        infoBox: {
            borderRadius: '12px',
            padding: '12px 14px',
            marginBottom: '14px',
            fontSize: '14px',
            fontWeight: '600',
        },
        errorBox: {
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
        },
        successBox: {
            background: '#ecfdf5',
            border: '1px solid #a7f3d0',
            color: '#047857',
        },
        button: {
            width: '100%',
            padding: '14px',
            borderRadius: '12px',
            background: 'linear-gradient(135deg, #f97316, #ea580c)',
            border: 'none',
            color: '#fff',
            fontSize: '15px',
            fontWeight: '700',
            cursor: 'pointer',
            boxShadow: '0 12px 24px rgba(249, 115, 22, 0.22)',
        },
        footerText: {
            marginTop: '16px',
            textAlign: 'center',
            color: '#475569',
            fontSize: '14px',
        },
        link: {
            color: '#2563eb',
            fontWeight: '700',
            textDecoration: 'none',
        },
    };

    return h(
        'div', { style: styles.page },
        h(
            'div', { style: styles.shell },
            h(
                'section', { style: styles.heroCard },
                h('div', { style: styles.heroBadge }, 'Member Registration'),
                h('h1', { style: styles.heroTitle }, 'Create your account and join the dashboard'),
                h('p', { style: styles.heroText }, 'Fill in your details once. After signup, log in with your phone number and password to view your own dashboard profile.'),
                h(
                    'ul', { style: styles.bulletList },
                    h('li', null, 'Users can see only their own saved details.'),
                    h('li', null, 'Admin can view all user records separately.'),
                    h('li', null, 'Use accurate phone and location details for easy access.')
                )
            ),
            h(
                'section', { style: styles.formCard },
                h('h2', { style: styles.title }, 'User Signup'),
                h('p', { style: styles.subtitle }, 'All fields are required. Your phone number and password will be used later for login.'),
                error ? h('div', { style: {...styles.infoBox, ...styles.errorBox } }, error) : null,
                successMessage ? h('div', { style: {...styles.infoBox, ...styles.successBox } }, successMessage) : null,
                h(
                    'form', {
                        onSubmit: handleSignup,
                        style: styles.formGrid,
                    },
                    ...fieldConfigs.map((field) => h(
                        'label', { key: field.key, style: styles.label },
                        field.label,
                        h('input', {
                            type: field.type,
                            value: formData[field.key],
                            onChange: updateField(field.key),
                            placeholder: field.label,
                            autoComplete: field.autoComplete || 'off',
                            required: true,
                            minLength: field.key === 'password' ? 4 : undefined,
                            style: styles.input,
                        })
                    )),
                    h(
                        'button', {
                            type: 'submit',
                            disabled: isSubmitting,
                            style: {
                                ...styles.button,
                                opacity: isSubmitting ? 0.75 : 1,
                                cursor: isSubmitting ? 'not-allowed' : 'pointer',
                            },
                        },
                        isSubmitting ? 'Creating Account...' : 'Create Account'
                    )
                ),
                h(
                    'p', { style: styles.footerText },
                    'Already have an account? ',
                    h(Link, { href: '/login', style: styles.link }, 'Go to login')
                ),
                h(
                    'p', { style: styles.footerText },
                    h(Link, { href: '/', style: styles.link }, 'Back to homepage')
                )
            )
        )
    );
}