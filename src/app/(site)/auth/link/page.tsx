import type { Metadata } from 'next';
import EmailLink from '@/components/auth/EmailLink';

export const metadata: Metadata = {
    title: 'Signing you in · CarVinLookup',
    robots: { index: false, follow: false },
};

// Where the link in a sign-in email leads.
export default function EmailLinkPage() {
    return <EmailLink />;
}
