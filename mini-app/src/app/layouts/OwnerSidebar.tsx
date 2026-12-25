/**Owner-only sidebar: 248px on desktop, 72px icon rail on tablet (DESIGN.md §4).
 * Each module expands to its pages; the manager panel shares the same component.*/

import { PanelSidebar } from "./PanelSidebar";

export function OwnerSidebar() {
  return <PanelSidebar role="OWNER" label="biznes egasi" rail />;
}
