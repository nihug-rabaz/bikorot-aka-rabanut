import { endpoints } from '@/api/endpoints'
import { AuditListScreen } from '@/components/audit-list-screen'

const load = () => endpoints.audits('mine')

export default function MyAuditsScreen() {
  return <AuditListScreen title="הביקורות שלי" subtitle="ביקורות שיצרת או שהשתתפת בהן" load={load} />
}
