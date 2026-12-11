import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { execFile } from 'child_process';
import { defineTool } from '@deepseek-ai/dsh-tools';

const __dirname = dirname(fileURLToPath(import.meta.url));
const exePath = join(__dirname, 'bin', 'winbg.exe');

export const inject = ['tools'];

export function apply(ctx, config) {
  async function runWinbg(args, exec) {
    return new Promise((resolve, reject) => {
      const child = execFile(exePath, args, { timeout: 30000 }, (error, stdout, stderr) => {
        if (error) {
          reject(error);
          return;
        }
        try {
          resolve(JSON.parse(stdout));
        } catch (e) {
          reject(new Error(`Failed to parse exe output: ${stdout}\nstderr: ${stderr}`));
        }
      });
      if (exec && exec.signal) {
        exec.signal.addEventListener('abort', () => {
          child.kill();
        });
      }
    });
  }

  ctx.tools.register(defineTool({
    name: 'winbg_find_window',
    description: 'Find windows by title, class, process name, or PID. Returns a list of matching windows with their properties.',
    parameters: {
      title: { type: 'string', description: 'Window title to search for (partial match by default)' },
      class: { type: 'string', description: 'Window class name to search for' },
      process: { type: 'string', description: 'Process name to filter by (e.g., notepad.exe)' },
      pid: { type: 'integer', description: 'Process ID to filter by' },
      nth: { type: 'integer', description: 'Return only the nth window (0-indexed) when multiple windows match' },
      match: { type: 'string', description: 'Match mode: contains (default) or exact' },
      exact: { type: 'boolean', description: 'Use exact match for title (default: false, overrides match)' },
      all: { type: 'boolean', description: 'List all windows including invisible ones (default: false)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          windows: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                hwnd: { type: 'integer' },
                title: { type: 'string' },
                class: { type: 'string' },
                pid: { type: 'integer' },
                visible: { type: 'boolean' },
                minimized: { type: 'boolean' },
                cloaked: { type: 'boolean' },
                width: { type: 'integer' },
                height: { type: 'integer' },
                dpi: { type: 'integer' },
                capability: { type: 'string' },
                elevated: { type: 'boolean' }
              },
              additionalProperties: true
            }
          }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['find_window'];
      if (args.title) exeArgs.push('--title', args.title);
      if (args.class) exeArgs.push('--class', args.class);
      if (args.process) exeArgs.push('--process', args.process);
      if (args.pid) exeArgs.push('--pid', String(args.pid));
      if (args.nth !== undefined) exeArgs.push('--nth', String(args.nth));
      if (args.match) exeArgs.push('--match', args.match);
      if (args.exact) exeArgs.push('--exact');
      if (args.all) exeArgs.push('--all');
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_screenshot',
    description: 'Take a screenshot of a window. Returns the path to the saved PNG file.',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND) to screenshot' },
      out: { type: 'string', description: 'Output file path (default: auto-generated in temp dir)' },
      region_x: { type: 'integer', description: 'Region X coordinate (client coords, optional)' },
      region_y: { type: 'integer', description: 'Region Y coordinate (client coords, optional)' },
      region_w: { type: 'integer', description: 'Region width (optional)' },
      region_h: { type: 'integer', description: 'Region height (optional)' },
      timeout_ms: { type: 'integer', description: 'Timeout in milliseconds (default: 1500)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          width: { type: 'integer' },
          height: { type: 'integer' },
          method: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['screenshot', '--hwnd', String(args.hwnd)];
      if (args.out) exeArgs.push('--out', args.out);
      if (args.region_x !== undefined) exeArgs.push('--region-x', String(args.region_x));
      if (args.region_y !== undefined) exeArgs.push('--region-y', String(args.region_y));
      if (args.region_w !== undefined) exeArgs.push('--region-w', String(args.region_w));
      if (args.region_h !== undefined) exeArgs.push('--region-h', String(args.region_h));
      if (args.timeout_ms !== undefined) exeArgs.push('--timeout-ms', String(args.timeout_ms));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_click',
    description: 'Click on a window at the specified coordinates. Uses PostMessage/SendMessageTimeout (no global input injection).',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND) to click' },
      x: { type: 'integer', required: true, description: 'X coordinate (client area)' },
      y: { type: 'integer', required: true, description: 'Y coordinate (client area)' },
      button: { type: 'string', description: 'Mouse button: left (default), right, middle, x1, x2' },
      count: { type: 'integer', description: 'Click count: 1 (default) or 2 for double-click' },
      verify: { type: 'boolean', description: 'Verify click was handled (default: true)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['click', '--hwnd', String(args.hwnd), '--x', String(args.x), '--y', String(args.y)];
      if (args.button) exeArgs.push('--button', args.button);
      if (args.count !== undefined) exeArgs.push('--count', String(args.count));
      if (args.verify === false) exeArgs.push('--no-verify');
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_click_input',
    description: 'Click on a window using SendInput (absolute screen coords). Reaches Chromium/Electron and GPU-composited windows that PostMessage cannot. Moves the real cursor to the target.',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND) to click' },
      x: { type: 'integer', required: true, description: 'X coordinate (client area)' },
      y: { type: 'integer', required: true, description: 'Y coordinate (client area)' },
      button: { type: 'string', description: 'Mouse button: left (default), right, middle' },
      count: { type: 'integer', description: 'Click count: 1 (default) or more' },
      verify: { type: 'boolean', description: 'Verify click was handled via frame diff (default: true)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['click_input', '--hwnd', String(args.hwnd), '--x', String(args.x), '--y', String(args.y)];
      if (args.button) exeArgs.push('--button', args.button);
      if (args.count !== undefined) exeArgs.push('--count', String(args.count));
      if (args.verify === false) exeArgs.push('--no-verify');
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_swipe',
    description: 'Drag/swipe on a window using SendInput: press at (x1,y1), move to (x2,y2) in steps, release. For virtual joysticks / slide controls.',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND)' },
      x1: { type: 'integer', required: true, description: 'Start X (client area)' },
      y1: { type: 'integer', required: true, description: 'Start Y (client area)' },
      x2: { type: 'integer', required: true, description: 'End X (client area)' },
      y2: { type: 'integer', required: true, description: 'End Y (client area)' },
      steps: { type: 'integer', description: 'Number of move steps (default 25)' },
      duration: { type: 'integer', description: 'Total drag duration in ms (default 300)' },
      button: { type: 'string', description: 'Mouse button: left (default), right, middle' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['swipe', '--hwnd', String(args.hwnd), '--x1', String(args.x1), '--y1', String(args.y1), '--x2', String(args.x2), '--y2', String(args.y2)];
      if (args.steps !== undefined) exeArgs.push('--steps', String(args.steps));
      if (args.duration !== undefined) exeArgs.push('--duration', String(args.duration));
      if (args.button) exeArgs.push('--button', args.button);
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_type_text',
    description: 'Type text into a window. Uses WM_CHAR messages (no global input injection).',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND) to type into' },
      text: { type: 'string', required: true, description: 'Text to type' },
      interval_ms: { type: 'integer', description: 'Interval between characters in milliseconds (default: 0)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['type_text', '--hwnd', String(args.hwnd), '--text', args.text];
      if (args.interval_ms !== undefined) exeArgs.push('--interval-ms', String(args.interval_ms));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_send_string',
    description: 'Send a text string to a window by posting WM_CHAR messages directly to the given hwnd. Unlike type_text it does not require an Edit/RichEdit child control, so it works with custom-rendered input controls (e.g. WeChat 4.0).',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND) to send to' },
      text: { type: 'string', required: true, description: 'Text to send' },
      interval_ms: { type: 'integer', description: 'Delay between characters in ms (default 0)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          sent: { type: 'integer' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['send_string', '--hwnd', String(args.hwnd), '--text', args.text];
      if (args.interval_ms !== undefined) exeArgs.push('--interval-ms', String(args.interval_ms));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_cleanup',
    description: 'Clean up resources (temp files, hooks, etc.) created by the winbg plugin.',
    parameters: {},
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      return await runWinbg(['cleanup'], exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_undo',
    description: 'Undo the last action in a window. Uses WM_UNDO or EM_UNDO messages.',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND)' },
      steps: { type: 'integer', description: 'Number of undo steps (default: 1)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          applied: { type: 'boolean' },
          remaining: { type: 'integer' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['undo', '--hwnd', String(args.hwnd)];
      if (args.steps !== undefined) exeArgs.push('--steps', String(args.steps));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_scroll',
    description: 'Scroll in a window using mouse wheel messages.',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND)' },
      x: { type: 'integer', required: true, description: 'X coordinate (client area)' },
      y: { type: 'integer', required: true, description: 'Y coordinate (client area)' },
      axis: { type: 'string', description: 'Scroll axis: vertical (default) or horizontal' },
      notches: { type: 'integer', description: 'Number of scroll notches (positive = down/right, default: 3)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          delivered: { type: 'boolean' },
          capture_leaked: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['scroll', '--hwnd', String(args.hwnd), '--x', String(args.x), '--y', String(args.y)];
      if (args.axis) exeArgs.push('--axis', args.axis);
      if (args.notches !== undefined) exeArgs.push('--notches', String(args.notches));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_key',
    description: 'Send keyboard input to a window. Supports single keys and shortcuts (e.g., ctrl+s).',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND)' },
      keys: { type: 'array', items: { type: 'string' }, required: true, description: 'Array of key names (e.g., ["ctrl", "s"] or ["f5"])' },
      hold_ms: { type: 'integer', description: 'Hold duration in milliseconds (default: 30)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          delivered: { type: 'boolean' },
          message: { type: 'string' }
        },
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['key', '--hwnd', String(args.hwnd), '--keys', args.keys.join(',')];
      if (args.hold_ms !== undefined) exeArgs.push('--hold-ms', String(args.hold_ms));
      return await runWinbg(exeArgs, exec);
    }
  }));

  ctx.tools.register(defineTool({
    name: 'winbg_wait_for',
    description: 'Wait for a condition to be met in a window (text match, pixel diff, or window existence).',
    parameters: {
      hwnd: { type: 'integer', required: true, description: 'Window handle (HWND)' },
      condition: { type: 'json', required: true, description: 'Condition object with type and parameters' },
      timeout_ms: { type: 'integer', description: 'Timeout in milliseconds (default: 3000)' },
      interval_ms: { type: 'integer', description: 'Polling interval in milliseconds (default: 100)' }
    },
    output: {
      schema: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          matched: { type: 'boolean' },
          elapsed_ms: { type: 'integer' },
          message: { type: 'string' }
        },
        additionalProperties: true,
        additionalProperties: true
      },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value, null, 2) }]
    },
    deferLoading: true,
    async execute(args, exec) {
      const exeArgs = ['wait_for', '--hwnd', String(args.hwnd)];
      if (args.condition) {
        exeArgs.push('--condition', JSON.stringify(args.condition));
      }
      if (args.timeout_ms !== undefined) exeArgs.push('--timeout-ms', String(args.timeout_ms));
      if (args.interval_ms !== undefined) exeArgs.push('--interval-ms', String(args.interval_ms));
      return await runWinbg(exeArgs, exec);
    }
  }));
}