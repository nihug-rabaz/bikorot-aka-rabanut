import { endpoints } from '@/api/endpoints'
import { useUser } from '@/auth/auth-context'
import { AuditListScreen } from '@/components/audit-list-screen'

const load = () => endpoints.audits('all')

export default function HistoryScreen() {
  const user = useUser()
  return (
    <AuditListScreen
      title="היסטוריית ביקורות"
      subtitle={user.isAdmin ? 'כל הביקורות במערכת' : 'כל הביקורות שלך'}
      load={load}
      initialTab="all"
    />
  )
}
