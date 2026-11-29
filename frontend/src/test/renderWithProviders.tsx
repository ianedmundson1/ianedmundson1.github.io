import { ThemeProvider } from "@/context/ThemeContext";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type React from "react";
import { MemoryRouter } from "react-router-dom";
import { render } from '@testing-library/react';

export const renderWithProviders = (ui: React.ReactElement) => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry:false}}});
    return render(
        <QueryClientProvider client={queryClient}>
            <ThemeProvider>
                <MemoryRouter>{ui}</MemoryRouter>
            </ThemeProvider>
        </QueryClientProvider>,
    );
};
