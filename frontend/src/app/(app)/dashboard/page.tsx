'use client';

import Link from 'next/link';
import { GraduationCap, Building2, Users, BookOpen, ArrowRight } from 'lucide-react';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/lib/stores/auth.store';
import { useClassrooms } from '@/lib/hooks/useClassrooms';
import { useInstitutions } from '@/lib/hooks/useInstitutions';
import { useUsers } from '@/lib/hooks/useUsers';

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const classroomsQuery = useClassrooms({ limit: 6, offset: 0 });
  const institutionsQuery = useInstitutions({ limit: 6, offset: 0 },);
  const usersQuery = useUsers(user?.institutionId ?? '', { limit: 6, offset: 0 }, Boolean(user?.institutionId));

  if (!user) {
    return null;
  }

  const stats = [
    {
      label: 'Role',
      value: user.role.replace('_', ' '),
      icon: GraduationCap,
    },
    {
      label: 'Classrooms',
      value: classroomsQuery.data?.meta.total ?? classroomsQuery.data?.data.length ?? 0,
      icon: BookOpen,
    },
    ...(user.role === 'super_admin'
      ? [
          {
            label: 'Institutions',
            value: institutionsQuery.data?.meta.total ?? institutionsQuery.data?.data.length ?? 0,
            icon: Building2,
          },
        ]
      : []),
    ...(user.role === 'admin'
      ? [
          {
            label: 'Users',
            value: usersQuery.data?.meta.total ?? usersQuery.data?.data.length ?? 0,
            icon: Users,
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Welcome back, {user.fullName.split(' ')[0]}</h1>
        <p className="mt-0.5 text-xs text-slate-600">Here's an overview of your account activity</p>
      </div>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.label} className="border-slate-200">
              <CardContent className="flex items-center gap-3 p-3">
                <div className="rounded-md bg-brand-50 p-2 text-brand-600">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    {item.label}
                  </p>
                  <p className="mt-0.5 text-lg font-semibold text-slate-900">{item.value}</p>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <Card className="border-slate-200 xl:col-span-2">
          <CardHeader>
            <CardTitle className="text-slate-900">Quick Actions</CardTitle>
            <CardDescription className="text-slate-600">Jump into the routes exposed by your role</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            <Link href="/classrooms">
              <Button fullWidth variant="default" className="w-full text-xs">
                <span>Open Classrooms</span>
                <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
            {user.role === 'student' ? (
              <Link href="/classrooms/join">
                <Button fullWidth variant="outline" className="w-full text-xs">
                  Join with Code
                </Button>
              </Link>
            ) : null}
            {(user.role === 'admin' || user.role === 'staff' || user.role === 'super_admin') ? (
              <Link href="/classrooms/new">
                <Button fullWidth variant="outline" className="w-full text-xs">
                  Create Classroom
                </Button>
              </Link>
            ) : null}
            {(user.role === 'admin' || user.role === 'super_admin') ? (
              <Link href="/users">
                <Button fullWidth variant="outline" className="w-full text-xs">
                  Manage Users
                </Button>
              </Link>
            ) : null}
            {user.role === 'super_admin' ? (
              <Link href="/institutions">
                <Button fullWidth variant="outline" className="w-full text-xs">
                  Institutions
                </Button>
              </Link>
            ) : null}
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-gradient-to-br from-brand-50 to-blue-50">
          <CardHeader>
            <Badge variant="outline" className="w-fit border-brand-200 bg-white text-brand-700 text-xs">
              Quick Tip
            </Badge>
            <CardTitle className="text-slate-900 mt-1 text-sm">Getting Started</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-slate-700 leading-relaxed">
              Access your classrooms, manage users, and organize assignments all from one place.
            </p>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
