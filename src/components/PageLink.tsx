import React from 'react';
import { useLocation } from 'react-router-dom';
import { resolvePublicSitePath } from '../utils/cmsHelpers';

export interface PageLinkProps extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  to: string;
}

/**
 * Standard document navigation anchor. When rendered inside the CMS Backend's `/site/*`
 * preview frame, keeps internal site navigation scoped under `/site/*`.
 */
export const PageLink: React.FC<PageLinkProps> = ({ to, children, ...rest }) => {
  const location = useLocation();
  const resolved = resolvePublicSitePath(to);

  let href = resolved;
  const inSitePreview =
    location.pathname === '/site' || location.pathname.startsWith('/site/');

  if (
    inSitePreview &&
    resolved.startsWith('/') &&
    !resolved.startsWith('/site') &&
    !resolved.startsWith('/admin')
  ) {
    href = resolved === '/' ? '/site' : `/site${resolved}`;
  }

  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
};
