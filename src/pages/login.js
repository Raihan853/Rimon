// pages/login.js
import axios from 'axios';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { createElement as h, useEffect, useState } from 'react';

const ADMIN_USERNAME = 'admin';

export default function Login() {
    const [mode, setMode] = useState('user');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const router = useRouter();

    useEffect(() => {
        if (!router.isReady) {
            return;
        }

        const selectedMode = router.query.role === 'admin' ? 'admin' : 'user';
        setMode(selectedMode);
        setPassword('');
        setError('');
    }, [router.isReady, router.query.role]);

    const switchMode = (nextMode) => {
        setPassword('');
        setError('');

        if (nextMode === 'admin') {
            router.replace('/login?role=admin');
            return;
        }

        router.replace('/login');
    };

    const handleLogin = async(event) => {
        event.preventDefault();
        setError('');

        if (mode === 'user' && !phoneNumber.trim()) {
            setError('Please enter your phone number.');
            return;
        }

        if (!password.trim()) {
            setError(mode === 'admin' ? 'Please enter the admin password.' : 'Please enter your password.');
            return;
        }

        setIsSubmitting(true);

        try {
            const payload = mode === 'admin' ? {
                username: ADMIN_USERNAME,
                password: password.trim(),
            } : {
                phoneNumber: phoneNumber.trim(),
                password: password.trim(),
            };

            const response = await axios.post('/api/auth/login', payload);
            const viewerRole = response && response.data && response.data.user && response.data.user.role ? response.data.user.role : mode;

            window.localStorage.setItem('token', response.data.token);
            window.localStorage.setItem('viewerRole', viewerRole);
            await router.push('/dashboard');
        } catch (err) {
            let message = 'Invalid login credentials';

            if (err && err.response && err.response.data && err.response.data.message) {
                message = err.response.data.message;
            }

            setError(message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const featureItems = mode === 'admin' ? [
        'Secure admin access for the dashboard.',
        'Review every saved member from one place.',
        'Manage records with a cleaner control panel.',
    ] : [
        'Sign in quickly with your phone number and password.',
        'View only your own personal dashboard details.',
        'Use the same credentials you created during signup.',
    ];

    const styles = {
        page: {
            minHeight: '100vh',
            position: 'relative',
            overflow: 'hidden',
            background: 'linear-gradient(135deg, #0f172a 0%, #1d4ed8 45%, #7c3aed 100%)',
            padding: '24px 16px',
            fontFamily: 'Arial, sans-serif',
        },
        shell: {
            position: 'relative',
            zIndex: 2,
            maxWidth: '1120px',
            margin: '0 auto',
            minHeight: 'calc(100vh - 48px)',
            display: 'grid',
            gridTemplateColumns: '1.08fr 0.92fr',
            gap: '24px',
            alignItems: 'center',
        },
        orb: {
            position: 'absolute',
            borderRadius: '999px',
            filter: 'blur(8px)',
            opacity: 0.34,
        },
        orbOne: {
            width: '240px',
            height: '240px',
            top: '50px',
            left: '-40px',
            background: '#60a5fa',
        },
        orbTwo: {
            width: '180px',
            height: '180px',
            right: '8%',
            top: '90px',
            background: '#c084fc',
        },
        orbThree: {
            width: '220px',
            height: '220px',
            right: '-30px',
            bottom: '30px',
            background: '#f9a8d4',
        },
        heroPanel: {
            color: '#ffffff',
            padding: '12px 6px',
        },
        badge: {
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            padding: '8px 14px',
            borderRadius: '999px',
            background: 'rgba(255,255,255,0.14)',
            border: '1px solid rgba(255,255,255,0.22)',
            fontSize: '12px',
            fontWeight: '700',
            letterSpacing: '0.4px',
            marginBottom: '16px',
            backdropFilter: 'blur(8px)',
        },
        heroTitle: {
            margin: '0 0 12px 0',
            fontSize: 'clamp(2rem, 4vw, 3.3rem)',
            fontWeight: '800',
            lineHeight: '1.1',
        },
        heroText: {
            margin: '0 0 18px 0',
            maxWidth: '580px',
            color: 'rgba(255,255,255,0.88)',
            lineHeight: '1.7',
            fontSize: '15px',
        },
        statRow: {
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
            gap: '12px',
            marginBottom: '18px',
        },
        statCard: {
            padding: '14px 16px',
            borderRadius: '18px',
            background: 'rgba(255,255,255,0.12)',
            border: '1px solid rgba(255,255,255,0.16)',
            backdropFilter: 'blur(10px)',
        },
        statLabel: {
            display: 'block',
            fontSize: '12px',
            color: 'rgba(255,255,255,0.74)',
            marginBottom: '4px',
        },
        statValue: {
            fontSize: '18px',
            fontWeight: '800',
            color: '#fff',
        },
        featureList: {
            listStyle: 'none',
            padding: 0,
            margin: 0,
            display: 'grid',
            gap: '10px',
        },
        featureItem: {
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '11px 14px',
            borderRadius: '14px',
            background: 'rgba(15, 23, 42, 0.18)',
            border: '1px solid rgba(255,255,255,0.12)',
            color: 'rgba(255,255,255,0.92)',
            lineHeight: '1.6',
            fontSize: '14px',
        },
        featureDot: {
            width: '10px',
            height: '10px',
            borderRadius: '999px',
            marginTop: '6px',
            background: 'linear-gradient(135deg, #fde68a, #fb7185)',
            flexShrink: 0,
        },
        card: {
            background: 'rgba(255,255,255,0.92)',
            borderRadius: '24px',
            padding: '24px',
            boxShadow: '0 22px 70px rgba(15, 23, 42, 0.28)',
            border: '1px solid rgba(255,255,255,0.6)',
            backdropFilter: 'blur(10px)',
        },
        modeToggle: {
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '8px',
            padding: '6px',
            borderRadius: '16px',
            background: '#e2e8f0',
            marginBottom: '18px',
        },
        toggleButton: {
            border: 'none',
            borderRadius: '12px',
            padding: '11px 10px',
            fontSize: '14px',
            fontWeight: '700',
            cursor: 'pointer',
            transition: 'all 0.2s ease',
        },
        title: {
            margin: '0 0 6px 0',
            fontSize: '29px',
            fontWeight: '800',
            color: '#0f172a',
        },
        subtitle: {
            margin: '0 0 18px 0',
            color: '#475569',
            fontSize: '14px',
            lineHeight: '1.7',
        },
        hintBox: {
            borderRadius: '14px',
            padding: '12px 14px',
            marginBottom: '14px',
            background: 'linear-gradient(135deg, #eff6ff, #f5f3ff)',
            border: '1px solid #c7d2fe',
            color: '#3730a3',
            fontSize: '14px',
            fontWeight: '700',
        },
        errorBox: {
            borderRadius: '14px',
            padding: '12px 14px',
            marginBottom: '14px',
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#b91c1c',
            fontSize: '14px',
            fontWeight: '600',
        },
        form: {
            display: 'grid',
            gap: '14px',
        },
        fieldLabel: {
            display: 'block',
            marginBottom: '7px',
            fontSize: '13px',
            fontWeight: '700',
            color: '#334155',
        },
        input: {
            width: '100%',
            boxSizing: 'border-box',
            borderRadius: '14px',
            border: '1px solid #cbd5e1',
            background: '#fff',
            padding: '13px 14px',
            fontSize: '15px',
            outline: 'none',
            transition: 'all 0.2s ease',
        },
        submitButton: {
            border: 'none',
            borderRadius: '14px',
            padding: '14px 16px',
            background: mode === 'admin' ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : 'linear-gradient(135deg, #2563eb, #0f172a)',
            color: '#fff',
            fontSize: '15px',
            fontWeight: '800',
            cursor: isSubmitting ? 'not-allowed' : 'pointer',
            boxShadow: mode === 'admin' ? '0 14px 28px rgba(124, 58, 237, 0.28)' : '0 14px 28px rgba(37, 99, 235, 0.24)',
            opacity: isSubmitting ? 0.75 : 1,
        },
        footerText: {
            margin: '16px 0 0 0',
            textAlign: 'center',
            color: '#475569',
            fontSize: '14px',
            lineHeight: '1.6',
        },
        link: {
            color: '#1d4ed8',
            fontWeight: '700',
            textDecoration: 'none',
        },
    };

    return h(
        'div', { style: styles.page },
        h('style', null, `
            @keyframes floatY {
                0%, 100% { transform: translateY(0px); }
                50% { transform: translateY(-14px); }
            }

            @keyframes fadeUp {
                from {
                    opacity: 0;
                    transform: translateY(18px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            .login-orb {
                animation: floatY 7s ease-in-out infinite;
            }

            .login-card,
            .login-hero {
                animation: fadeUp 0.55s ease both;
            }

            .mode-button:hover {
                transform: translateY(-1px);
            }

            .login-input:focus {
                border-color: #6366f1;
                box-shadow: 0 0 0 4px rgba(99, 102, 241, 0.15);
            }

            .submit-button {
                transition: transform 0.2s ease, box-shadow 0.2s ease;
            }

            .submit-button:hover {
                transform: translateY(-2px);
            }

            @media (max-width: 900px) {
                .login-shell {
                    grid-template-columns: 1fr !important;
                    min-height: auto !important;
                    padding-top: 24px;
                    padding-bottom: 24px;
                }
            }

            @media (max-width: 520px) {
                .login-card {
                    padding: 18px !important;
                    border-radius: 20px !important;
                }

                .login-mode-toggle {
                    grid-template-columns: 1fr !important;
                }
            }
        `),
        h('div', { className: 'login-orb', style: {...styles.orb, ...styles.orbOne } }),
        h('div', { className: 'login-orb', style: {...styles.orb, ...styles.orbTwo, animationDelay: '1.2s' } }),
        h('div', { className: 'login-orb', style: {...styles.orb, ...styles.orbThree, animationDelay: '2.1s' } }),
        h(
            'div', { className: 'login-shell', style: styles.shell },
            h(
                'section', { className: 'login-hero', style: styles.heroPanel },
                h('div', { style: styles.badge }, mode === 'admin' ? 'Admin Secure Access' : 'Member Login Portal'),
                h('h1', { style: styles.heroTitle }, mode === 'admin' ? 'Open the admin dashboard with secure access' : 'Welcome back to your personal dashboard'),
                h('p', { style: styles.heroText }, mode === 'admin' ? 'Sign in to review every saved member record, manage data, and keep the dashboard organized from one responsive control panel.' : 'Log in with your phone number and password to view your saved profile details in a clean, fast, and mobile-friendly dashboard experience.'),
                h(
                    'div', { style: styles.statRow },
                    h('div', { style: styles.statCard }, h('span', { style: styles.statLabel }, 'Access Type'), h('strong', { style: styles.statValue }, mode === 'admin' ? 'Admin' : 'User')),
                    h('div', { style: styles.statCard }, h('span', { style: styles.statLabel }, 'Security'), h('strong', { style: styles.statValue }, mode === 'admin' ? 'Protected' : 'Private')),
                    h('div', { style: styles.statCard }, h('span', { style: styles.statLabel }, 'Layout'), h('strong', { style: styles.statValue }, 'Responsive')),
                ),
                h(
                    'ul', { style: styles.featureList },
                    ...featureItems.map((item) => h(
                        'li', { key: item, style: styles.featureItem },
                        h('span', { style: styles.featureDot }),
                        h('span', null, item)
                    ))
                )
            ),
            h(
                'section', { className: 'login-card', style: styles.card },
                h(
                    'div', { className: 'login-mode-toggle', style: styles.modeToggle },
                    h('button', {
                        type: 'button',
                        className: 'mode-button',
                        onClick: () => switchMode('user'),
                        style: {
                            ...styles.toggleButton,
                            background: mode === 'user' ? 'linear-gradient(135deg, #2563eb, #1d4ed8)' : 'transparent',
                            color: mode === 'user' ? '#fff' : '#334155',
                            boxShadow: mode === 'user' ? '0 8px 20px rgba(37, 99, 235, 0.22)' : 'none',
                        },
                    }, 'User Login'),
                    h('button', {
                        type: 'button',
                        className: 'mode-button',
                        onClick: () => switchMode('admin'),
                        style: {
                            ...styles.toggleButton,
                            background: mode === 'admin' ? 'linear-gradient(135deg, #7c3aed, #4f46e5)' : 'transparent',
                            color: mode === 'admin' ? '#fff' : '#334155',
                            boxShadow: mode === 'admin' ? '0 8px 20px rgba(124, 58, 237, 0.22)' : 'none',
                        },
                    }, 'Admin Login')
                ),
                h('h2', { style: styles.title }, mode === 'admin' ? 'Admin Dashboard Login' : 'User Login'),
                h('p', { style: styles.subtitle }, mode === 'admin' ? 'Enter your admin password below to access all member data and control dashboard actions.' : 'Sign in with the phone number and password you used during signup to open your personal dashboard.'),
                error ? h('div', { style: styles.errorBox }, error) : null,
                h(
                    'form', { onSubmit: handleLogin, style: styles.form },
                    mode === 'user' ? h(
                        'label', { style: styles.fieldLabel },
                        'Phone Number',
                        h('input', {
                            className: 'login-input',
                            type: 'text',
                            placeholder: 'Enter your phone number',
                            value: phoneNumber,
                            onChange: (event) => setPhoneNumber(event.target.value),
                            autoComplete: 'tel',
                            required: true,
                            style: styles.input,
                        })
                    ) : null,
                    h(
                        'label', { style: styles.fieldLabel },
                        mode === 'admin' ? 'Admin Password' : 'Password',
                        h('input', {
                            className: 'login-input',
                            type: 'password',
                            placeholder: mode === 'admin' ? 'Enter your admin password' : 'Enter your password',
                            value: password,
                            onChange: (event) => setPassword(event.target.value),
                            autoComplete: mode === 'admin' ? 'current-password' : 'current-password',
                            required: true,
                            style: styles.input,
                        })
                    ),
                    h('button', {
                        type: 'submit',
                        disabled: isSubmitting,
                        className: 'submit-button',
                        style: styles.submitButton,
                    }, isSubmitting ? 'Signing in...' : (mode === 'admin' ? 'Open Admin Dashboard' : 'Login Now'))
                ),
                h(
                    'p', { style: styles.footerText },
                    'Back to ',
                    h(Link, { href: '/', style: styles.link }, 'homepage')
                ),
                mode === 'user' ? h(
                    'p', { style: styles.footerText },
                    'Need an account? ',
                    h(Link, { href: '/signup', style: styles.link }, 'Create one here')
                ) : null
            )
        )
    );
}