// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { it, expect, vi, afterEach } from 'vitest';
import App from './app';
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
it('conexão acessível não persiste PAT e apresenta erro', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response('{}', { status: 401 })),
      ),
  );
  render(<App />);
  expect(
    screen.getByRole('heading', { name: 'Conecte seu repositório' }),
  ).toBeDefined();
  fireEvent.change(screen.getByLabelText('Token pessoal do GitHub'), {
    target: { value: 'fake-session' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Testar e conectar' }));
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Token inválido',
  );
  expect(localStorage.length).toBe(0);
});
