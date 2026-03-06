const chalk = require('chalk');

function pad(value) {
    return String(value).padStart(2, '0');
}

function timestamp() {
    const now = new Date();
    return `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
}

function prefix(message) {
    return `${chalk.gray(`[${timestamp()}]`)} ${message}`;
}

function formatDuration(startedAt, finishedAt) {
    const durationMs = Math.max(0, new Date(finishedAt) - new Date(startedAt));
    const totalSeconds = Math.floor(durationMs / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    if (minutes === 0) {
        return `${seconds}s`;
    }

    return `${minutes}m ${pad(seconds)}s`;
}

function createLogger() {
    return {
        raw(message) {
            console.log(prefix(message));
        },
        header(message) {
            console.log(prefix(chalk.bold.white(message)));
        },
        divider() {
            console.log(prefix(chalk.gray('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')));
        },
        info(message) {
            console.log(prefix(chalk.cyan(message)));
        },
        success(message) {
            console.log(prefix(chalk.green(`✓ ${message}`)));
        },
        warn(message) {
            console.log(prefix(chalk.yellow(message)));
        },
        error(message) {
            console.error(prefix(chalk.red(`✗ ${message}`)));
        },
        color: chalk,
        formatDuration,
    };
}

module.exports = {
    createLogger,
    formatDuration,
};
