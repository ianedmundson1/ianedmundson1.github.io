import { screen, waitFor, within } from '@testing-library/react';
import { vi, beforeEach, afterEach } from 'vitest';
import SeattleFire911Page from '../SeattleFire911Page';
import {renderWithProviders} from '@/test/renderWithProviders'

type Route = { status: number; body: unknown} | 'pending';

const stubFetch = (routes: Record<string, Route>) => {
 vi.mocked(globalThis.fetch).mockImplementation((input) => {
    const url = String(input);
    const segment = Object.keys(routes).find((s) => url.endsWith(`/${s}`));
    const route = (segment ? routes[segment] : undefined) ?? 'pending';
    if (route === 'pending') return new Promise(() => {});
    return Promise.resolve(
      new Response(JSON.stringify(route.body), {
        status: route.status,
        headers: { 'content-type': 'application/json' },
      }),
    );
  });
}
const renderPage = () => renderWithProviders(<SeattleFire911Page />)
describe('SeattleFire911Page', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('renders the hero and source heading immediately', () => {
    stubFetch({});
    renderPage();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Seattle Fire 911 Calls' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Source' })).toBeInTheDocument();
  });

  it('shows the loading state while the metadata request is in flight', () => {
    stubFetch({});
    renderPage();
    expect(screen.getByText(/loading source metadata/i)).toBeInTheDocument();
  });

  it('renders the metadata once it loads', async () => {
    stubFetch({
      metadata: { status: 200, body: { 
          table: 'cat.schema.fire_911',
          rowCount: 12345,
          fetchedAt: '2026-05-20T14:30:00Z'}}
      });
    renderPage();
    await waitFor(() => {
      expect(screen.getByText('cat.schema.fire_911')).toBeInTheDocument();
    });
    expect(screen.getByText('12,345')).toBeInTheDocument();
  });

  it('shows an error message when the fetch fails', async () => {
    stubFetch({
      metadata: {status: 503, body: {detail: 'down' } }
    });
    renderPage();
    await waitFor(() => {
      const sourceSection = screen.getByRole('region', { name: /source/i });
      expect(within(sourceSection).getByRole('alert')).toHaveTextContent(
        /could not load source metadata/i,
      );
    });
  });

  it('links back to the analytics hub', () => {
    stubFetch({});
    renderPage();
    const link = screen.getByRole('link', { name: /back to analytics/i });
    expect(link).toHaveAttribute('href', '/analytics');
  });

  it('shows recent calls once they load', async () => {
    stubFetch({
      'recent-calls': { status: 200, body: {
        table:'t', fetchedAt: '2026-05-20T14:30:00Z',
        calls: [{ incidentNumber: 'F1', datetime: '2026-05-20T14:00:00Z', type: 'Aid Response',
              address: '1st Ave', latitude: null, longitude: null }],
      }}
    });
    renderPage();
    const section = screen.getByRole('region', {name: /recent calls/i});
    await within(section).findByText('Aid Response');
    expect(within(section).getByText('1st Ave')).toBeInTheDocument();
    expect(within(section).getByText('#F1')).toBeInTheDocument();
  });

  it('shows a loading message while recent calls are in flight', () => {
    stubFetch({});
    renderPage();
    const section = screen.getByRole('region', {name: /recent calls/i});
    expect(within(section).getByText(/loading recent calls/i)).toBeInTheDocument();
  });

  it('shows an error when recent calls fail to load', async () => {
    stubFetch({ 'recent-calls': { status: 503, body: { detail: 'down' } } });
    renderPage();
    const section = screen.getByRole('region', {name: /recent calls/i});
    expect(await within(section).findByRole('alert')).toHaveTextContent(/could not load recent calls/i);
  });

  it('shows calls by call type once they load', async () => {
    stubFetch({
      'last-24h-by-category': { status: 200, body: {
        table: 't', windowEnd: '2026-05-20T14:00:00Z', fetchedAt: '2026-05-20T14:30:00Z',
        buckets: [{ type: 'Aid Response', count: 5 }, { type: 'Medic Response', count: 3 }],
      }}
    });
    renderPage();
    const section = screen.getByRole('region', {name: /calls by call type/i});
    expect(await within(section).findByRole('group', { name: /calls by call type/i })).toBeInTheDocument();
  });

  it('shows a no-calls message and no chart when there are no buckets', async () => {
    stubFetch({
      'last-24h-by-category': { status: 200, body: {
        table: 't', windowEnd: '2026-05-20T14:00:00Z', fetchedAt: '2026-05-20T14:30:00Z',
        buckets: [],
      }}
    });
    renderPage();
    const section = screen.getByRole('region', {name: /calls by call type/i});
    expect(await within(section).findByText(/no calls in the last 24 hours/i)).toBeInTheDocument();
    expect(within(section).queryByRole('group')).toBeNull();
  });

  it('shows an error when calls by call type fail to load', async () => {
    stubFetch({ 'last-24h-by-category': { status: 503, body: { detail: 'down' } } });
    renderPage();
    const section = screen.getByRole('region', {name: /calls by call type/i});
    expect(await within(section).findByRole('alert')).toHaveTextContent(/could not load calls by call type/i);
    expect(within(section).getByText(/window unavailable/i)).toBeInTheDocument();
  });

  it('shows loading messages while calls by call type are in flight', async () => {
    stubFetch({});
    renderPage();
    const section = screen.getByRole('region', {name: /calls by call type/i});
    expect(within(section).getByText(/loading calls by call type/i)).toBeInTheDocument();
    expect(within(section).getByText(/loading window/i)).toBeInTheDocument();
  });
});