/** Who may do what in the admin pages (docs/admin-plan.md). The values are the `user_role` enum. */
export const ROLES = {
  user: { label: 'ประชาชน', can: 'แจ้งจุดเสี่ยงและดูแผนที่' },
  moderator: { label: 'ผู้ตรวจรายงาน', can: 'ตรวจรายงาน ส่งต่อหน่วยงาน ให้คำเตือนผู้แจ้ง' },
  editor: { label: 'ผู้เขียนข่าว', can: 'เขียน แก้ เผยแพร่ และซ่อนข่าว' },
  agency: { label: 'หน่วยงาน', can: 'ตอนนี้ใช้ได้เท่าประชาชน รอ API สำหรับหน่วยงาน' },
  admin: { label: 'ผู้ดูแลระบบ', can: 'ทุกอย่าง รวมถึงบทบาท บัญชีผู้ใช้ และรายชื่อหน่วยงาน' },
} as const;
export type Role = keyof typeof ROLES;

export const isAdmin = (role: string) => role === 'admin';
export const isEditor = (role: string) => role === 'editor' || role === 'admin';
export const isStaff = (role: string) => role === 'moderator' || isEditor(role);
