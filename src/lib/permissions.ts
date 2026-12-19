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
}

export type AdminPermissionKey = keyof AdminPermissions;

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
    id: 'full',
    label: 'Full Admin',
    permissions: FULL_ADMIN_PERMISSIONS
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
      view_readers: false
    }
  },
  {
    id: 'editor',
    label: 'Content Editor',
    permissions: {
      manage_pages: true,
      manage_menu: false,
      manage_books: true,
      manage_chapters: true,
      manage_poetry: true,
      manage_lens: true,
      manage_community: true,
      manage_support: false,
      view_readers: false
    }
  },
  {
    id: 'support',
    label: 'Customer Care',
    permissions: {
      manage_pages: false,
      manage_menu: false,
      manage_books: false,
      manage_chapters: false,
      manage_poetry: false,
      manage_lens: false,
      manage_community: true,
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
    manage_menu: obj.manage_menu !== false,
    manage_books: obj.manage_books !== false,
    manage_chapters: obj.manage_chapters !== false,
    manage_poetry: obj.manage_poetry !== false,
    manage_lens: obj.manage_lens !== false,
    manage_community: obj.manage_community !== false,
    manage_support: obj.manage_support !== false,
    view_readers: obj.view_readers !== false
  };
}

export function countGrantedPermissions(perms: AdminPermissions): number {
  return ADMIN_PERMISSION_META.filter((item) => perms[item.key]).length;
}
