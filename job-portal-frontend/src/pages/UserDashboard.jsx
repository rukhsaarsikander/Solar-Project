import DashboardLayout from '../components/DashboardLayout';

export default function UserDashboard() {
    return (
        <DashboardLayout title="User Dashboard">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-8 shadow-sm">
                <h2 className="text-xl font-bold text-slate-800">This is the user dashboard.</h2>
            </section>
        </DashboardLayout>
    );
}
