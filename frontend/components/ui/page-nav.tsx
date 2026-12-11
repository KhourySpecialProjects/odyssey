"use client";

import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface PageNavProps {
  currentPage: number;
  updatePage: (num: number) => void;
  totalPages: number;
}
// page navigation
export function PageNav({ currentPage, updatePage, totalPages }: PageNavProps) {
  const handleNextPage = () => {
    if (currentPage < totalPages) {
      updatePage(currentPage + 1);
    }
  };

  const handlePrevPage = () => {
    if (currentPage > 1) {
      updatePage(currentPage - 1);
    }
  };

  const handlePageClick = (pageNum: number) => {
    updatePage(pageNum);
  };

  return (
    <div className="mt-4 flex items-center justify-end">
      <div className="flex gap-2">
        <Button
          key="prev"
          variant="ghost"
          size="icon-sm"
          onClick={handlePrevPage}
          disabled={currentPage === 1}
          aria-label="chevron-left"
          className={totalPages === 0 ? "invisible" : "visible"}
        >
          <ChevronLeft />
        </Button>

        {/* Page Numbers */}
        {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) =>
          (pageNum >= currentPage - 1 && pageNum <= currentPage + 1) ||
          pageNum == totalPages ||
          pageNum == 1 ? (
            <Button
              key={`page-${pageNum}`}
              variant={pageNum === currentPage ? "outline" : "ghost"}
              size="sm"
              onClick={() => handlePageClick(pageNum)}
              disabled={currentPage == pageNum}
              className="font-bold"
            >
              {pageNum}
            </Button>
          ) : totalPages > 3 &&
            (pageNum === totalPages - 1 || pageNum === 2) ? (
            <div key={`ellipsis-${pageNum}`} className="flex items-end pb-2">
              <p>...</p>
            </div>
          ) : null,
        )}
        <Button
          key="next"
          variant="ghost"
          size="icon-sm"
          onClick={handleNextPage}
          disabled={currentPage === totalPages}
          aria-label="chevron-right"
          className={totalPages === 0 ? "invisible" : "visible"}
        >
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}
