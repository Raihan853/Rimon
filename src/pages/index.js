// pages/index.js
import Link from 'next/link';
import { createElement as h } from 'react';

const shellStyle = {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0',
    width: '100%',
    backgroundImage: 'linear-gradient(rgba(7, 18, 33, 0.62), rgba(7, 18, 33, 0.82)), url("/home.jpeg")',
    backgroundSize: 'cover',
    backgroundPosition: 'center center',
    backgroundRepeat: 'no-repeat',
};

const wrapperStyle = {
    width: '100%',
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '24px',
    color: '#f8fafc',
};

const heroCardStyle = {
    width: '100%',
    maxWidth: '980px',
    textAlign: 'center',
    background: 'rgba(15, 23, 42, 0.70)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    borderRadius: '24px',
    padding: '32px',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.28)',
    backdropFilter: 'blur(6px)',
};

const optionCardStyle = {
    flex: '1 1 280px',
    background: 'rgba(255, 255, 255, 0.12)',
    border: '1px solid rgba(255, 255, 255, 0.18)',
    borderRadius: '18px',
    padding: '20px',
    marginTop: '18px',
};

const linkStyle = {
    display: 'inline-block',
    marginTop: '10px',
    padding: '10px 16px',
    borderRadius: '999px',
    background: '#22c55e',
    color: '#04130a',
    textDecoration: 'none',
    fontWeight: '700',
};

const adminLinkStyle = {
    ...linkStyle,
    background: '#facc15',
    color: '#1f2937',
};

export default function Home() {
    return h(
        'main', { style: shellStyle },
        h(
            'section', { style: wrapperStyle },
            h(
                'div', { style: heroCardStyle },
                h('p', { style: { margin: '0 0 8px', color: '#93c5fd', fontWeight: '700', letterSpacing: '0.08em', textTransform: 'uppercase' } }, 'Welcome'),
                h('h1', { style: { margin: '0 0 12px', fontSize: 'clamp(2rem, 5vw, 3.25rem)', lineHeight: '1.1', textAlign: 'center' } }, 'Nazipur Government High School Batch 2k18'),
                h('p', { style: { margin: '0 auto 12px', maxWidth: '700px', color: '#dbeafe', fontSize: '1rem', textAlign: 'center' } }, ),
                h('p', { style: { margin: '0 auto', color: '#cbd5e1', textAlign: 'center' } }, ),
                h(
                    'div', { style: { display: 'flex', flexWrap: 'wrap', gap: '18px', marginTop: '18px', justifyContent: 'center' } },
                    h(
                        'div', { style: optionCardStyle },
                        h('h2', { style: { marginTop: 0 } }, 'User Options'),
                        h('p', { style: { color: '#e2e8f0' } }, 'Create a new account or log in to view your own saved details.'),
                        h(Link, { href: '/signup', style: linkStyle }, 'Create User Account'),
                        h('span', { style: { display: 'inline-block', width: '10px' } }),
                        h(Link, { href: '/login', style: linkStyle }, 'User Login')
                    ),
                    h(
                        'div', { style: optionCardStyle },
                        h('h2', { style: { marginTop: 0 } }, 'Admin Dashboard Login'),
                        h('p', { style: { margin: '0 0 6px', color: '#e2e8f0' } }, ),
                        h('p', { style: { margin: '0 0 12px', color: '#e2e8f0' } }, ),
                        h(Link, { href: '/login?role=admin', style: adminLinkStyle }, 'Open Admin Login')
                    )
                )
            )
        )
    );
}