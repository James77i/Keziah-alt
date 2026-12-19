export interface AdminPermissions {
  manage_pages: boolean;
  manage_menu: boolean;
  manage_books: boolean;
  manage_chapters: boolean;
  manage_poetry: boolean;
  manage_lens: boolean;
  manage_community: boolean;
  manage_support: boolean;
  view_readers: boolean;
  /** Optional application role tag persisted inside admin_permissions JSON */
  app_role?: AppRoleKey;
}

export type AdminPermissionKey = Exclude<keyof AdminPermissions, 'app_role'>;

export type AppRoleKey =
  | 'super_admin'
  | 'administrator'
  | 'editor'
  | 'author'
  | 'contributor'
  | 'subscriber';

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  manage_pages: true,
  manage_menu: true,
  manage_books: true,
  manage_chapters: true,
  manage_poetry: true,
  manage_lens: true,
  manage_community: true,
  manage_support: true,
  view_readers: true
};

export const READER_NO_PERMISSIONS: AdminPermissions = {
  manage_pages: false,
  manage_menu: false,
  manage_books: false,
  manage_chapters: false,
  manage_poetry: false,
  manage_lens: false,
  manage_community: false,
  manage_support: false,
  view_readers: false
};

export const APP_ROLE_META: Array<{
  key: AppRoleKey;
  label: string;
  dbRole: 'super_admin' | 'admin' | 'reader';
  summary: string;
  functions: string[];
  permissions: AdminPermissions;
  assignable: boolean;
}> = [
  {
    key: 'super_admin',
    label: 'Super Admin',
    dbRole: 'super_admin',
    summary: 'Network owner with unrestricted site, security, and role-management authority.',
    functions: [
      'Assign or revoke all user roles',
      'Customize individual capability restrictions',
      'Full control over pages, menus, books, users & payments'
    ],
    permissions: { ...FULL_ADMIN_PERMISSIONS, app_role: 'super_admin' },
    assignable: false
  },
  {
    key: 'administrator',
    label: 'Administrator',
    dbRole: 'admin',
    summary: 'Full site administration across content, layout, menus, support, and reader records.',
    functions: [
      'Build & publish full-width pages and site menus',
      'Manage books, chapters, poetry, lens & community',
      'Handle support tickets & view readers/sales'
    ],
    permissions: { ...FULL_ADMIN_PERMISSIONS, app_role: 'administrator' },
    assignable: true
  },
  {
    key: 'editor',
    label: 'Editor',
    dbRole: 'admin',
    summary: 'Publishes and manages all website pages, books, chapters, poetry, photography & channels.',
    functions: [
      'Edit & publish pages in Page Builder',
      'Manage books, chapters, poems & photography',
      'Post official community broadcasts (no menu or sales access)'
    ],
    permissions: {
      manage_pages: true,
      manage_menu: false,
      manage_books: true,
      manage_chapters: true,
      manage_poetry: true,
      manage_lens: true,
      manage_community: true,
      manage_support: false,
      view_readers: false,
      app_role: 'editor'
    },
    assignable: true
  },
  {
    key: 'author',
    label: 'Author',
    dbRole: 'admin',
    summary: 'Writes, uploads, and publishes stories, poems, and photography albums.',
    functions: [
      'Write & publish chapters in Author Studio',
      'Upload & manage poems in Poetry Room',
      'Upload photos & albums in Through My Lens'
    ],
    permissions: {
      manage_pages: false,
      manage_menu: false,
      manage_books: false,
      manage_chapters: true,
      manage_poetry: true,
      manage_lens: true,
      manage_community: false,
      manage_support: false,
      view_readers: false,
      app_role: 'author'
    },
    assignable: true
  },
  {
    key: 'contributor',
    label: 'Contributor',
    dbRole: 'admin',
    summary: 'Writes and edits chapter & poem drafts for review without changing site layout or sales.',
    functions: [
      'Draft content in Author Studio & Poetry Room',
      'Cannot modify pages, menus, pricing, or users',
      'Cannot access customer tickets or reader records'
    ],
    permissions: {
      manage_pages: false,
      manage_menu: false,
      manage_books: false,
      manage_chapters: true,
      manage_poetry: true,
      manage_lens: false,
      manage_community: false,
      manage_support: false,
      view_readers: false,
      app_role: 'contributor'
    },
    assignable: true
  },
  {
    key: 'subscriber',
    label: 'Subscriber',
    dbRole: 'reader',
    summary: 'Registered reader with access to reading room, bookmarks, community chats & support.',
    functions: [
      'Manage profile, reading shelf & bookmarks',
      'Join E2EE direct messages & WhatsApp-style groups',
      'Submit help & support inquiries'
    ],
    permissions: { ...READER_NO_PERMISSIONS, app_role: 'subscriber' },
    assignable: true
  }
];

export const ASSIGNABLE_APP_ROLES = APP_ROLE_META.filter((r) => r.assignable);

export const ADMIN_PERMISSION_META: Array<{
  key: AdminPermissionKey;
  label: string;
  description: string;
}> = [
  {
    key: 'manage_pages',
    label: 'Page Builder CMS',
    description: 'Design, drag, reorder, and publish full-width sections on live website pages'
  },
  {
    key: 'manage_menu',
    label: 'Site Menu & Branding',
    description: 'Edit website navigation links, labels, order, visibility, and header wordmark'
  },
  {
    key: 'manage_books',
    label: 'Books & Pricing',
    description: 'Manage book availability, Naira prices, and database catalog sync'
  },
  {
    key: 'manage_chapters',
    label: 'Author Studio',
    description: 'Write, edit, reorder, and publish free or premium book chapters'
  },
  {
    key: 'manage_poetry',
    label: 'Poetry Room Studio',
    description: 'Upload, edit, reorder, publish, or remove poems in The Poetry Room'
  },
  {
    key: 'manage_lens',
    label: 'Through My Lens Studio',
    description: 'Create image categories, upload new photography, and manage albums'
  },
  {
    key: 'manage_community',
    label: 'Community Channels & Feed',
    description: 'Post official broadcasts and moderate public feed posts (never private E2EE chats)'
  },
  {
    key: 'manage_support',
    label: 'Customer Service',
    description: 'View reader support tickets, update status, and send replies'
  },
  {
    key: 'view_readers',
    label: 'Readers & Sales',
    description: 'View registered reader accounts and Paystack book purchases'
  }
];

export const ADMIN_PERMISSION_PRESETS: Array<{
  id: string;
  label: string;
  permissions: AdminPermissions;
}> = [
  {
    id: 'administrator',
    label: 'Administrator',
    permissions: { ...FULL_ADMIN_PERMISSIONS, app_role: 'administrator' }
  },
  {
    id: 'editor',
    label: 'Editor',
    permissions: APP_ROLE_META.find((r) => r.key === 'editor')!.permissions
  },
  {
    id: 'author',
    label: 'Author',
    permissions: APP_ROLE_META.find((r) => r.key === 'author')!.permissions
  },
  {
    id: 'contributor',
    label: 'Contributor',
    permissions: APP_ROLE_META.find((r) => r.key === 'contributor')!.permissions
  },
  {
    id: 'designer',
    label: 'Site Designer',
    permissions: {
      manage_pages: true,
      manage_menu: true,
      manage_books: false,
      manage_chapters: false,
      manage_poetry: false,
      manage_lens: true,
      manage_community: false,
      manage_support: false,
      view_readers: false,
      app_role: 'editor'
    }
  },
  {
    id: 'restricted',
    label: 'Restrict All',
    permissions: { ...READER_NO_PERMISSIONS, app_role: 'contributor' }
  }
];

export function sanitizeAdminPermissions(raw: unknown): AdminPermissions {
  if (!raw || typeof raw !== 'object') {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  const obj = raw as Record<string, unknown>;
  const rawRole = typeof obj.app_role === 'string' ? obj.app_role : undefined;
  const validAppRole: AppRoleKey | undefined = APP_ROLE_META.some((r) => r.key === rawRole)
    ? (rawRole as AppRoleKey)
    : undefined;
  return {
    manage_pages: obj.manage_pages !== false,
    manage_menu: obj.manage_menu !== false,
    manage_books: obj.manage_books !== false,
    manage_chapters: obj.manage_chapters !== false,
    manage_poetry: obj.manage_poetry !== false,
    manage_lens: obj.manage_lens !== false,
    manage_community: obj.manage_community !== false,
    manage_support: obj.manage_support !== false,
    view_readers: obj.view_readers !== false,
    ...(validAppRole ? { app_role: validAppRole } : {})
  };
}

export function getAppRoleMeta(key: AppRoleKey) {
  return APP_ROLE_META.find((r) => r.key === key) || APP_ROLE_META[APP_ROLE_META.length - 1];
}

export function resolveAppRole(
  dbRole: string | null | undefined,
  rawPerms: unknown,
  email?: string | null
): AppRoleKey {
  if (email?.toLowerCase() === 'iamimohjames@gmail.com' || dbRole === 'super_admin') {
    return 'super_admin';
  }
  if (dbRole !== 'admin') {
    return 'subscriber';
  }
  const perms = sanitizeAdminPermissions(rawPerms);
  if (perms.app_role && perms.app_role !== 'super_admin' && perms.app_role !== 'subscriber') {
    return perms.app_role;
  }
  const count = countGrantedPermissions(perms);
  if (count >= 8) return 'administrator';
  if (perms.manage_pages && perms.manage_books) return 'editor';
  if (perms.manage_chapters && perms.manage_poetry && perms.manage_lens) return 'author';
  if (perms.manage_chapters || perms.manage_poetry) return 'contributor';
  return 'administrator';
}

export function getAppRoleLabel(key: AppRoleKey): string {
  return getAppRoleMeta(key).label;
}

export function countGrantedPermissions(perms: AdminPermissions): number {
  return ADMIN_PERMISSION_META.filter((item) => perms[item.key]).length;
}
