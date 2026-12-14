import { forwardRef, type AnchorHTMLAttributes } from "react";
import { Link } from "react-router-dom";
const DesktopLink = forwardRef<HTMLAnchorElement, AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>(function DesktopLink({ href, ...props }, ref) {
  return <Link ref={ref} to={href} {...props} />;
});
export default DesktopLink;
