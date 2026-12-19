export type Query = Record<string, string>;
export type Course = {
  id: string;
  name: string;
  starts: string;
  ends: string;
  opens: string;
  closes: string;
  active: boolean;
  signup: boolean;
  writing: boolean;
  privacy: string;
  links: string;
  contact: string;
  boards: Record<string, { label: string; enabled: boolean }>;
  options: Record<string, string[]>;
};
export type Member = {
  uid: string;
  name: string;
  company: string;
  role: string;
  status: string;
  created_at: string;
};
export type Post = {
  id: string;
  board: string;
  category: string;
  title: string;
  body: string;
  site: string;
  reply: string;
  answered_at: string;
  private: boolean;
  assigned: string;
  writer: string;
  likes: number;
  liked: boolean;
  mine: boolean;
  filename: string;
  path: string;
  created_at: string;
  published: boolean;
  pinned: boolean;
  since: string;
  until_date: string;
};
export type Faq = {
  id: string;
  title: string;
  body: string;
  category: string;
  position: number;
  published: boolean;
  source: string;
};
export type Data = {
  demo: boolean;
  email: string;
  role: string;
  tab: string;
  q: Query;
  level: number;
  courses: string[];
  course: Course;
  me: Member;
  posts?: Post[];
  notices?: Post[];
  faqs?: Faq[];
  my: { total: number; done: number };
  members?: Member[];
  staff: Member[];
  templates: Faq[];
  total: number;
  stats: {
    members: number;
    pending: number;
    today: number;
    total: number;
    done: number;
    late: number;
    boards: Record<string, number>;
    sites: Record<string, number>;
  };
  logs: { created_at: string; action: string; name: string; target: string }[];
};
export const paths: Query = {
  home: "/",
  inquiry: "/inquiry",
  mysuni: "/mysuniqna",
  academy: "/siteqna",
  notice: "/notices",
  faq: "/faq",
  mine: "/my-posts",
  account: "/account",
  admin: "/admin",
  "admin-members": "/admin/members",
  "admin-posts": "/admin/posts",
  "admin-faq": "/admin/faq",
  "admin-notice": "/admin/notices",
  "admin-settings": "/admin/settings",
};
export const boards = ["inquiry", "mysuni", "academy"];
export const roles: Query = {
  owner: "최고관리자",
  admin: "운영 관리자",
  student: "교육생",
  pending: "승인 대기",
  blocked: "이용 제한",
  rejected: "승인 반려",
  approved: "승인 완료",
};
export function label(c: Course, b: string) {
  return c.boards[b]?.label || b;
}
export const day = (s: string) =>
  new Date(s)
    .toLocaleDateString("sv-SE", { timeZone: "Asia/Seoul" })
    .replaceAll("-", ".");
export const url = (q: Query, extra: Query) =>
  "?" + new URLSearchParams({ ...q, page: "1", ...extra }).toString();
