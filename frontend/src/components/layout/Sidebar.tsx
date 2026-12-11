import { APP_VERSION, APP_VERSION_LABEL } from '../../config/appVersion';
import { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, FileText, Plus, Users, UserPlus, Building2, Download, X, FolderOpen, Briefcase, Gavel, Shield, FileSearch, Bell, ShieldCheck, FileSpreadsheet, Mail, ChevronDown, ChevronRight, Tag } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useRolePath } from '../../utils/rolePath';
import { can, Resource } from '../../config/permissions';
import { normalizeRole, getRoleBadgeLabel } from '../../config/roles';
import { EDL_LOGO } from '../../config/branding';
import { OPENING_SHEET_MENU, buildOpeningSheetUrl } from '../../config/openingSheetMenu';

interface SidebarProps {
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

interface NavSubItem {
  title: string;
  path: string;
  icon: React.ReactNode;
  resource?: Resource;
  action?: 'view' | 'add' | 'edit' | 'delete';
  allowedRoles?: string[];
}

interface NavItem {
  title: string;
  path: string;
  icon: React.ReactNode;
  resource?: Resource;
  action?: 'view' | 'add' | 'edit' | 'delete';
  allowedRoles?: string[];
  subItems?: NavSubItem[];
  isCollapsible?: boolean;
}

export function Sidebar({ isOpen, setIsOpen }: SidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { prefix } = useRolePath();

  // Collapsible state for groups (e.g. Letters, Opening Sheets)
  // undefined / false = open by default; true = user manually collapsed
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Helper to determine if a subItem is active (supporting query params like ?template=...)
  const isSubItemActive = (subPath: string) => {
    const [pathPart, queryPart] = subPath.split('?');
    const isPathMatch = location.pathname === pathPart ||
      (pathPart === '/clerk/clerk1/opening-sheet' && location.pathname.includes('/opening-sheet'));

    if (!isPathMatch) return false;

    if (queryPart) {
      const subParams = new URLSearchParams(queryPart);
      const locParams = new URLSearchParams(location.search);
      const expectedTemplate = subParams.get('template');
      if (expectedTemplate) {
        const currentTemplate = locParams.get('template');
        return currentTemplate === expectedTemplate;
      }
    }
    return true;
  };

  const handleGroupBarClick = (item: NavItem) => {
    const isManuallyCollapsed = collapsedGroups[item.title] === true;
    const willBeExpanded = isManuallyCollapsed; // if it was collapsed, it becomes expanded

    setCollapsedGroups(prev => ({
      ...prev,
      [item.title]: !prev[item.title]
    }));

    // If expanding (or keeping expanded) and item has path, navigate to the group's default target
    if (willBeExpanded && item.path) {
      const isAlreadyOnChild = item.subItems?.some(
        sub => location.pathname === sub.path || location.pathname.startsWith(`${sub.path}/`)
      );
      if (!isAlreadyOnChild) {
        navigate(item.path);
      }
    }
  };

  // Auto-close sidebar on route change when in mobile/tablet drawer mode (<1024px)
  useEffect(() => {
    if (isOpen) {
      setIsOpen(false);
    }
  }, [location.pathname]);

  // Close sidebar on ESC key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, setIsOpen]);

  const canonicalRole = normalizeRole(user?.role);
  const isClerk1 = canonicalRole === 'clerk1';

  const hasRoleAccess = (allowed: string[] | undefined) => {
    if (!allowed) return true;
    const allowedCanonical = allowed.map(r => normalizeRole(r));
    return allowedCanonical.includes(canonicalRole) || (canonicalRole === 'super_admin' && allowedCanonical.includes('admin'));
  };

  const isVisible = (item: { resource?: Resource; action?: 'view' | 'add' | 'edit' | 'delete'; allowedRoles?: string[] }) => {
    if (item.resource && item.action) {
      return can(user?.role, item.resource, item.action);
    }
    if (item.allowedRoles) {
      return hasRoleAccess(item.allowedRoles);
    }
    return true;
  };

  // NAVIGATION CONFIGURATION FOR CLERK 1
  const clerk1NavItems: NavItem[] = [
    {
      title: 'Dashboard',
      path: `${prefix}/dashboard`,
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      title: 'Tender Records',
      path: `${prefix}/records`,
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Add Tender',
      path: '/clerk/clerk1/tenders/add',
      icon: <Plus className="w-5 h-5" />
    },
    {
      title: 'Letters',
      path: '/clerk/clerk1/letters/bec-appointment',
      icon: <Mail className="w-5 h-5" />,
      isCollapsible: true,
      subItems: [
        {
          title: 'BEC Appointment Letter',
          path: '/clerk/clerk1/letters/bec-appointment',
          icon: <FileText className="w-4 h-4" />
        }
      ]
    },
    {
      title: 'Opening Sheets',
      path: '/clerk/clerk1/opening-sheet?template=building_rental',
      icon: <FileSpreadsheet className="w-5 h-5" />,
      isCollapsible: true,
      subItems: OPENING_SHEET_MENU.map((item) => {
        const match = location.pathname.match(/\/tenders\/([^/]+)/);
        const activeTenderId = match?.[1] || sessionStorage.getItem('lastOpeningSheetTenderId');
        return item.children && item.children.length > 0
          ? {
              title: item.label,
              path: buildOpeningSheetUrl({
                tenderId: item.children[0]?.alwaysUseSelectionPage ? null : activeTenderId,
                templateKey: item.children[0]?.templateKey || 'building_rental',
                slug: item.children[0]?.slug,
              }),
              icon: <FileSpreadsheet className="w-4 h-4" />,
              isCollapsible: true,
              subItems: item.children.map((child) => ({
                title: child.label,
                path: buildOpeningSheetUrl({
                  tenderId: child.alwaysUseSelectionPage ? null : activeTenderId,
                  templateKey: child.templateKey || 'building_rental',
                  slug: child.slug,
                }),
                icon: <FileSpreadsheet className="w-4 h-4" />,
              })),
            }
          : {
              title: item.label,
              path: buildOpeningSheetUrl({
                tenderId: item.alwaysUseSelectionPage ? null : activeTenderId,
                templateKey: item.templateKey || 'building_rental',
                slug: item.slug,
              }),
              icon: <FileSpreadsheet className="w-4 h-4" />,
            };
      })
    }
  ];

  // NAVIGATION CONFIGURATION FOR CLERK 2
  const clerk2NavItems: NavItem[] = [
    {
      title: 'Dashboard',
      path: `${prefix}/dashboard`,
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      title: 'Tender Records',
      path: `${prefix}/records`,
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Add New Record',
      path: `${prefix}/records/add`,
      icon: <Plus className="w-5 h-5" />
    },
    {
      title: 'Manage Tender',
      path: '/clerk/clerk2/tenders',
      icon: <FolderOpen className="w-5 h-5" />
    },
    {
      title: 'Reports',
      path: '/clerk/clerk2/reports',
      icon: <FileSpreadsheet className="w-5 h-5" />,
      resource: 'reports',
      action: 'view'
    }
  ];

  // NAVIGATION CONFIGURATION FOR CLERK 3
  const clerk3NavItems: NavItem[] = [
    {
      title: 'Dashboard',
      path: `${prefix}/dashboard`,
      icon: <LayoutDashboard className="w-5 h-5" />
    },
    {
      title: 'Tender Records',
      path: `${prefix}/records`,
      icon: <FileText className="w-5 h-5" />
    },
    {
      title: 'Add New Record',
      path: '/clerk/clerk3/records/add',
      icon: <Plus className="w-5 h-5" />
    },
    {
      title: 'Letters',
      path: '/clerk/clerk3/letters/bid-bond-extend',
      icon: <Mail className="w-5 h-5" />,
      isCollapsible: true,
      subItems: [
        {
          title: 'Bid Bond Extend Letter',
          path: '/clerk/clerk3/letters/bid-bond-extend',
          icon: <FileText className="w-4 h-4" />
        },
        {
          title: 'Performance Bond Extend Letter',
          path: '/clerk/clerk3/letters/performance-bond-extend',
          icon: <FileText className="w-4 h-4" />
        }
      ]
    }
  ];

  // NAVIGATION CONFIGURATION - DYNAMIC ROLE PREFIXED PATHS (FOR ADMIN, PROCUREMENT, CLERK 2-4, ETC.)
  const defaultNavItems: NavItem[] = [{
    title: 'Dashboard',
    path: `${prefix}/dashboard`,
    icon: <LayoutDashboard className="w-5 h-5" />
  }, {
    title: 'Records',
    path: `${prefix}/records`,
    icon: <FileText className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'All Records',
      path: `${prefix}/records`,
      icon: <FileText className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Record',
      path: `${prefix}/records/add`,
      icon: <Plus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'Categories',
    path: `${prefix}/categories`,
    icon: <FolderOpen className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'Category List',
      path: `${prefix}/categories`,
      icon: <FolderOpen className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Category',
      path: `${prefix}/categories/add`,
      icon: <Plus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'Units',
    path: `${prefix}/departments`,
    icon: <Briefcase className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'Unit List',
      path: `${prefix}/departments`,
      icon: <Briefcase className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Unit',
      path: `${prefix}/departments/add`,
      icon: <Plus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'Staff',
    path: `${prefix}/tec-staff`,
    icon: <Users className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'Staff List',
      path: `${prefix}/tec-staff`,
      icon: <Users className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Staff',
      path: `${prefix}/tec-staff/add`,
      icon: <UserPlus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'Bidders',
    path: `${prefix}/bidders`,
    icon: <Building2 className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'Supplier List',
      path: `${prefix}/bidders`,
      icon: <Building2 className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Supplier',
      path: `${prefix}/bidders/add`,
      icon: <Plus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'BEC Committee',
    path: `${prefix}/bid-opening`,
    icon: <Gavel className="w-5 h-5" />,
    action: 'view',
    subItems: [{
      title: 'View All Committees',
      path: `${prefix}/bid-opening`,
      icon: <Gavel className="w-4 h-4" />,
      action: 'view'
    }, {
      title: 'Add Committee',
      path: `${prefix}/bid-opening/add`,
      icon: <Plus className="w-4 h-4" />,
      action: 'add'
    }]
  }, {
    title: 'User Management',
    path: `${prefix}/users`,
    icon: <Shield className="w-5 h-5" />,
    allowedRoles: ['admin', 'super_admin'],
    subItems: [{
      title: 'All Users',
      path: `${prefix}/users`,
      icon: <Shield className="w-4 h-4" />
    }, {
      title: 'Add User',
      path: `${prefix}/users/add`,
      icon: <UserPlus className="w-4 h-4" />
    }]
  }, {
    title: 'PL Codes',
    path: `${prefix}/pl-codes`,
    icon: <Tag className="w-5 h-5" />,
    allowedRoles: ['admin', 'super_admin']
  }, {
    title: 'Email Settings',
    path: `${prefix}/email-settings`,
    icon: <Mail className="w-5 h-5" />,
    allowedRoles: ['admin', 'super_admin']
  }, {
    title: 'Audit Log',
    path: `${prefix}/audit-log`,
    icon: <FileSearch className="w-5 h-5" />,
    allowedRoles: ['admin', 'super_admin']
  }, {
    title: 'Notification Log',
    path: `${prefix}/notifications`,
    icon: <Bell className="w-5 h-5" />,
    allowedRoles: ['admin', 'super_admin']
  }, {
    title: 'Access Rights',
    path: `${prefix}/access-rights`,
    icon: <ShieldCheck className="w-5 h-5" />,
    allowedRoles: ['super_admin']
  }, {
    title: 'Reports',
    path: '/clerk/clerk2/reports',
    icon: <FileSpreadsheet className="w-5 h-5" />,
    resource: 'reports',
    action: 'view'
  }, {
    title: 'Export',
    path: `${prefix}/export`,
    icon: <Download className="w-5 h-5" />,
    resource: 'reports',
    action: 'view'
  }];

  const isClerk2 = canonicalRole === 'clerk2';
  const isClerk3 = canonicalRole === 'clerk3';

  const filteredNavItems = isClerk1
    ? clerk1NavItems
    : isClerk2
      ? clerk2NavItems
      : isClerk3
        ? clerk3NavItems
        : defaultNavItems
            .filter(item => isVisible(item))
            .map(item => ({
              ...item,
              subItems: item.subItems?.filter(sub => isVisible(sub))
            }));

  return <>
      <div className={`fixed inset-0 bg-black/60 z-20 lg:hidden transition-opacity duration-200 ${isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'}`} onClick={() => setIsOpen(false)} />
      <aside
        style={{ background: 'var(--sidebar-bg, linear-gradient(180deg, #6B0720 0%, #8B0A2B 60%, #5A0519 100%))', width: 'var(--sidebar-w, 260px)' }}
        className={`fixed top-0 left-0 z-30 h-[100dvh] w-[260px] text-white transform transition-transform duration-200 ease-in-out flex flex-col border-r border-[#A50D32]/30 shadow-2xl ${isOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 lg:static`}
      >
        <div className="flex items-center justify-between h-[64px] px-3.5 border-b border-[#A50D32]/30 flex-shrink-0 bg-black/15">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="bg-white/95 rounded-lg p-0.5 shadow-sm flex items-center justify-center w-10 h-10 flex-shrink-0 border border-white/40">
              <img src={EDL_LOGO} alt="EDL" className="w-full h-auto object-contain max-h-7" />
            </div>
            <div className="min-w-0">
              <span className="text-[18px] font-bold text-white tracking-tight leading-tight block truncate">
                Tender Management
              </span>
              {user?.role && (
                <span className="text-[13px] font-semibold tracking-wide text-[#FFE08A] block leading-tight">
                  {getRoleBadgeLabel(user.role)}
                </span>
              )}
            </div>
          </div>
          <button onClick={() => setIsOpen(false)} className="lg:hidden text-white/80 hover:text-white p-2 rounded-lg hover:bg-white/10 min-w-[44px] min-h-[44px] flex items-center justify-center" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        </div>
        <nav className="flex-1 px-3 py-1.5 space-y-[2px] overflow-y-auto sidebar-scrollbar">
          {filteredNavItems.map(item => {
            const hasSubItems = Boolean(item.subItems && item.subItems.length > 0);

            // Collapsible accordion group (for Clerk 1 Letters and Opening Sheets)
            if (hasSubItems && item.isCollapsible) {
              const isChildActive = item.subItems?.some(sub => isSubItemActive(sub.path)) ?? false;
              // Default to expanded, or if user toggled it
              const isManuallyCollapsed = collapsedGroups[item.title] === true;
              const isExpanded = !isManuallyCollapsed;

              return (
                <div key={item.title} className="space-y-[2px]">
                  <button
                    type="button"
                    onClick={() => handleGroupBarClick(item)}
                    aria-expanded={isExpanded}
                    aria-label={`${item.title} menu`}
                    className={`w-full flex items-center justify-between px-3 h-[40px] rounded-lg text-[14px] font-medium transition-all duration-150 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                      isChildActive
                        ? 'bg-white/15 text-[#FFE08A] font-semibold border-l-2 border-[#F5B700]'
                        : 'text-white/90 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <span className="w-[18px] h-[18px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">
                        {item.icon}
                      </span>
                      <span className="truncate">{item.title}</span>
                    </div>
                    <span className="text-white/60 ml-1 flex-shrink-0">
                      {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    </span>
                  </button>

                   {isExpanded && (
                    <div className="space-y-[2px] pl-2 pt-0.5 border-l border-white/10 ml-3.5">
                      {item.subItems?.map((subItem: any) => {
                        if (subItem.isCollapsible && subItem.subItems && subItem.subItems.length > 0) {
                          const hasActiveChild = subItem.subItems.some((c: any) => isSubItemActive(c.path));
                          const isNestedOpen = hasActiveChild
                            ? collapsedGroups[subItem.title] !== true
                            : collapsedGroups[subItem.title] === false;
                          return (
                            <div key={subItem.title} className="space-y-[2px]">
                              <button
                                type="button"
                                aria-expanded={isNestedOpen}
                                onClick={() =>
                                  setCollapsedGroups((prev) => ({
                                    ...prev,
                                    [subItem.title]: isNestedOpen,
                                  }))
                                }
                                className={`w-full flex items-center justify-between gap-2 px-3 h-[38px] rounded-lg text-[13px] font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                                  hasActiveChild
                                    ? 'bg-white/10 text-[#FFE08A] font-semibold'
                                    : 'text-white/80 hover:text-white hover:bg-white/10'
                                }`}
                              >
                                <span className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-[16px] h-[16px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[16px] [&>svg]:h-[16px]">
                                    {subItem.icon}
                                  </span>
                                  <span className="truncate">{subItem.title}</span>
                                </span>
                                <span className="text-white/60 flex-shrink-0">
                                  {isNestedOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                </span>
                              </button>
                              {isNestedOpen && (
                                <div className="space-y-[2px] pl-3 pt-0.5 border-l border-white/10 ml-3.5">
                                  {subItem.subItems.map((child: any) => {
                                    const childActive = isSubItemActive(child.path);
                                    return (
                                      <NavLink
                                        key={child.path}
                                        to={child.path}
                                        end
                                        aria-current={childActive ? 'page' : undefined}
                                        className={`flex items-center gap-2.5 px-3 h-[36px] rounded-lg text-[13px] font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                                          childActive
                                            ? 'bg-gradient-to-r from-[#F5B700] to-[#FFD24D] text-[#5A0519] font-bold shadow-md shadow-black/20'
                                            : 'text-white/80 hover:text-white hover:bg-white/10'
                                        }`}
                                      >
                                        <span className="w-[15px] h-[15px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[15px] [&>svg]:h-[15px]">
                                          {child.icon}
                                        </span>
                                        <span className="truncate">{child.title}</span>
                                      </NavLink>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        }

                        const active = isSubItemActive(subItem.path);
                        return (
                          <NavLink
                            key={subItem.path}
                            to={subItem.path}
                            end
                            aria-current={active ? 'page' : undefined}
                            className={
                              `flex items-center gap-2.5 px-3 h-[38px] rounded-lg text-[13px] font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                                active
                                  ? 'bg-gradient-to-r from-[#F5B700] to-[#FFD24D] text-[#5A0519] font-bold shadow-md shadow-black/20'
                                  : 'text-white/80 hover:text-white hover:bg-white/10'
                              }`
                            }
                          >
                            <span className="w-[16px] h-[16px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[16px] [&>svg]:h-[16px]">
                              {subItem.icon}
                            </span>
                            <span className="truncate">{subItem.title}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            // Normal single link
            if (!hasSubItems) {
              return (
                <div key={item.path}>
                  <NavLink
                    to={item.path}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 h-[40px] rounded-lg text-[14px] font-medium transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                        isActive
                          ? 'bg-gradient-to-r from-[#F5B700] to-[#FFD24D] text-[#5A0519] font-bold shadow-md shadow-black/20'
                          : 'text-white/90 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <span className="w-[18px] h-[18px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">{item.icon}</span> <span className="truncate">{item.title}</span>
                  </NavLink>
                </div>
              );
            }

            // Static grouped sub-items (legacy defaultNavItems)
            return (
              <div key={item.title || item.path} className="space-y-[2px]">
                <div className="px-3 pt-3 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#FFE08A]/85 mt-0.5 first:mt-0">
                  {item.title}
                </div>
                {item.subItems?.map(subItem => (
                  <NavLink
                    key={subItem.path}
                    to={subItem.path}
                    end
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 px-3 h-[38px] rounded-lg text-[14px] font-medium transition-all duration-150 ml-1 outline-none focus-visible:ring-2 focus-visible:ring-[#F5B700] ${
                        isActive
                          ? 'bg-gradient-to-r from-[#F5B700] to-[#FFD24D] text-[#5A0519] font-bold shadow-md shadow-black/20'
                          : 'text-white/90 hover:text-white hover:bg-white/10'
                      }`
                    }
                  >
                    <span className="w-[18px] h-[18px] flex items-center justify-center flex-shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">{subItem.icon}</span> <span className="truncate">{subItem.title}</span>
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
        <div
          className="px-3 py-2 text-center text-[11px] text-[#FFE08A]/60 select-none flex-shrink-0 hidden sm:block"
          title={`v${APP_VERSION}`}
        >
          {APP_VERSION_LABEL}
        </div>
      </aside>
    </>;
}
