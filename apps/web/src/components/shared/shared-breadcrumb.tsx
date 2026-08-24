"use client";

import { HouseIcon as Home } from "@phosphor-icons/react";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@tibiarise/ui";
import { useTranslations } from "next-intl";
import React from "react";
import { Link } from "@/i18n/routing";

export interface BreadcrumbItemProps {
  label: string;
  href?: string;
}

interface SharedBreadcrumbProps {
  items: BreadcrumbItemProps[];
  className?: string;
}

export function SharedBreadcrumb({ items, className }: SharedBreadcrumbProps) {
  const t = useTranslations("General");
  return (
    <Breadcrumb className={className}>
      <BreadcrumbList className="flex items-center gap-2 text-sm text-ink">
        <BreadcrumbItem>
          <BreadcrumbLink
            asChild
            className="flex items-center gap-1 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
          >
            <Link href="/">
              <Home className="w-4 h-4" />
              {t("home")}
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>

        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <React.Fragment key={`${item.label}-${index}`}>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                {isLast ? (
                  <BreadcrumbPage className="text-foreground font-medium">
                    {item.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    asChild
                    className="flex items-center gap-1 hover:text-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                  >
                    <Link href={item.href || "#"}>{item.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </React.Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
