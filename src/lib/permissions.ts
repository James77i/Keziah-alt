export interface AdminPermissions {
  manage_pages: boolean;
  manage_books: boolean;
  manage_chapters: boolean;
  manage_support: boolean;
  view_readers: boolean;
}

export type AdminPermissionKey = keyof AdminPermissions;

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  manage_pages: true,
  manage_books: true,
  manage_chapters: true,
  manage_support: true,
  view_readers: true
};

export const READER_NO_PERMISSIONS: AdminPermissions = {
  manage_pages: false,
  manage_books: false,
  manage_chapters: false,
  manage_support: false,
  view_readers: false
};

export const ADMIN_PERMISSION_META: Array<{
  key: AdminPermissionKey;
  label: string;
  description: string;
}> = [
  {
    key: 'manage_pages',
    label: 'Page Builder CMS',
    description: 'Drag, reorder, edit, and publish sections on live website pages'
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
    id: 'full',
    label: 'Full Admin',
    permissions: FULL_ADMIN_PERMISSIONS
  },
  {
    id: 'editor',
    label: 'Content & Page Editor',
    permissions: {
      manage_pages: true,
      manage_books: true,
      manage_chapters: true,
      manage_support: false,
      view_readers: false
    }
  },
  {
    id: 'support',
    label: 'Customer Care',
    permissions: {
      manage_pages: false,
      manage_books: false,
      manage_chapters: false,
      manage_support: true,
      view_readers: true
    }
  },
  {
    id: 'restricted',
    label: 'Restrict All',
    permissions: READER_NO_PERMISSIONS
  }
];

export function sanitizeAdminPermissions(raw: unknown): AdminPermissions {
  if (!raw || typeof raw !== 'object') {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  const obj = raw as Record<string, unknown>;
  return {
    manage_pages: obj.manage_pages !== false,
    manage_books: obj.manage_books !== false,
    manage_chapters: obj.manage_chapters !== false,
    manage_support: obj.manage_support !== false,
    view_readers: obj.view_readers !== false
  };
}

export function countGrantedPermissions(perms: AdminPermissions): number {
  return ADMIN_PERMISSION_META.filter((item) => perms[item.key]).length;
}
