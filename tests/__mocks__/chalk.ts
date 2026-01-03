/**
 * Mock for chalk module to avoid ESM issues in Jest tests
 */

const createChalk = () => {
    const handler: ProxyHandler<any> = {
        get: (target, prop) => {
            if (prop === 'default') return createChalk();
            if (typeof prop === 'string') {
                // Return a function that just returns its input for any color/style
                const fn = (str: string) => str;
                // Allow chaining like chalk.red.bold("text")
                return new Proxy(fn, handler);
            }
            return target[prop];
        },
        apply: (target, thisArg, args) => {
            return args[0] || '';
        }
    };

    return new Proxy(((str: string) => str) as any, handler);
};

const chalk = createChalk();

export default chalk;
export const red = (s: string) => s;
export const green = (s: string) => s;
export const blue = (s: string) => s;
export const yellow = (s: string) => s;
export const cyan = (s: string) => s;
export const magenta = (s: string) => s;
export const white = (s: string) => s;
export const gray = (s: string) => s;
export const grey = (s: string) => s;
export const bold = (s: string) => s;
export const dim = (s: string) => s;
export const underline = (s: string) => s;
