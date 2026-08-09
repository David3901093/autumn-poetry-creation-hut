#!/usr/bin/env node
/**
 * install-zcode-assets.mjs
 *
 * 把仓库 skills/ 目录下的 ZCode skill + command 安装到本机用户级目录：
 *   - skills/<name>/SKILL.md   → ~/.zcode/skills/<name>/SKILL.md
 *   - skills/<name>/command.md → ~/.zcode/commands/<name>.md
 *
 * 用途：让 /写 和 /古文 这两个 slash command 在 ZCode 任何工作目录都能用，
 * 不再绑定到项目本地的 .agents/ 目录。两台电脑切换时，clone 项目后跑一次此脚本即可。
 *
 * 用法：
 *   node scripts/install-zcode-assets.mjs          # 安装/更新
 *   node scripts/install-zcode-assets.mjs --check  # 只检查不写入
 *   npm run setup:zcode                            # 等价于上面第一条
 */
import { readdir, readFile, writeFile, mkdir, stat, access } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { homedir, platform } from 'node:os'

// ─── 路径解析 ──────────────────────────────────────────────────────────────
const REPO_ROOT = new URL('../', import.meta.url).pathname
  // Windows 上 URL.pathname 会以 /C:/ 开头，去掉前导斜杠
  .replace(/^\//, '')

const SKILLS_SRC = join(REPO_ROOT, 'skills')
const CHECK_ONLY = process.argv.includes('--check')

// ZCode 用户级目录跨平台不同：
//   Windows: C:\Users\<user>\.zcode\
//   macOS/Linux: ~/.zcode/
// homedir() 三平台都正确返回用户主目录。
const ZCODE_HOME = join(homedir(), '.zcode')
const ZCODE_SKILLS_DIR = join(ZCODE_HOME, 'skills')
const ZCODE_COMMANDS_DIR = join(ZCODE_HOME, 'commands')

// ─── 辅助 ──────────────────────────────────────────────────────────────────
const isWindows = platform() === 'win32'
const GREEN = isWindows ? '' : '\x1b[32m'
const YELLOW = isWindows ? '' : '\x1b[33m'
const RED = isWindows ? '' : '\x1b[31m'
const DIM = isWindows ? '' : '\x1b[2m'
const RESET = isWindows ? '' : '\x1b[0m'

function log(kind, msg) {
  const colors = { ok: GREEN, warn: YELLOW, err: RED, info: DIM }
  console.log(`${colors[kind] ?? ''}${msg}${RESET}`)
}

async function ensureDir(p) {
  await mkdir(p, { recursive: true })
}

/** 读取文件，不存在返回 null */
async function readOrNull(p) {
  try {
    return await readFile(p, 'utf8')
  } catch {
    return null
  }
}

// ─── 主流程 ────────────────────────────────────────────────────────────────
async function main() {
  console.log(`\n${DIM}═══ ZCode Assets Installer ═══${RESET}\n`)

  // 1. 检查源目录
  if (!existsSync(SKILLS_SRC)) {
    log('err', `✗ 找不到源目录: ${SKILLS_SRC}`)
    log('info', '  请确认你在项目根目录运行此脚本。')
    process.exit(1)
  }

  // 2. 扫描 skills/ 下的子目录
  const entries = await readdir(SKILLS_SRC, { withFileTypes: true })
  const skillDirs = entries.filter((e) => e.isDirectory()).map((e) => e.name)

  if (skillDirs.length === 0) {
    log('warn', `⚠ skills/ 目录下没有任何 skill 子目录`)
    process.exit(0)
  }

  log('info', `源目录:   ${SKILLS_SRC}`)
  log('info', `目标目录: ${ZCODE_HOME}`)
  log('info', `检测到 ${skillDirs.length} 个 skill: ${skillDirs.join(', ')}\n`)

  if (CHECK_ONLY) {
    log('info', '── 检查模式（--check），不写入 ─\n')
  }

  // 3. 确保目标目录存在
  if (!CHECK_ONLY) {
    await ensureDir(ZCODE_SKILLS_DIR)
    await ensureDir(ZCODE_COMMANDS_DIR)
  }

  // 4. 逐个安装
  let installed = 0
  let skipped = 0
  let updated = 0

  for (const name of skillDirs) {
    const srcSkill = join(SKILLS_SRC, name, 'SKILL.md')
    const srcCommand = join(SKILLS_SRC, name, 'command.md')

    // 4a. 安装 SKILL.md → ~/.zcode/skills/<name>/SKILL.md
    const skillContent = await readOrNull(srcSkill)
    if (skillContent === null) {
      log('warn', `  ⚠ ${name}: 缺少 SKILL.md，跳过`)
      skipped++
      continue
    }

    const dstSkill = join(ZCODE_SKILLS_DIR, name, 'SKILL.md')
    const existing = await readOrNull(dstSkill)

    if (CHECK_ONLY) {
      const status = existing === null ? '缺失' : existing === skillContent ? '最新' : '需更新'
      log(existing === skillContent ? 'ok' : 'warn', `  ${status.padEnd(4)} skill: ${name}`)
      continue
    }

    if (existing === skillContent) {
      log('ok', `  ✓ skill 已是最新: ${name}`)
    } else {
      await ensureDir(join(ZCODE_SKILLS_DIR, name))
      await writeFile(dstSkill, skillContent, 'utf8')
      if (existing === null) {
        log('ok', `  ✓ 安装 skill: ${name}`)
        installed++
      } else {
        log('ok', `  ↻ 更新 skill: ${name}`)
        updated++
      }
    }

    // 4b. 安装 command.md → ~/.zcode/commands/<name>.md（可选）
    const cmdContent = await readOrNull(srcCommand)
    if (cmdContent === null) {
      // 没有 command.md 是合法的（纯 skill 无 slash command）
      continue
    }

    const dstCmd = join(ZCODE_COMMANDS_DIR, `${name}.md`)
    const existingCmd = await readOrNull(dstCmd)

    if (CHECK_ONLY) {
      const status = existingCmd === null ? '缺失' : existingCmd === cmdContent ? '最新' : '需更新'
      log(existingCmd === cmdContent ? 'ok' : 'warn', `  ${status.padEnd(4)} cmd:   /${name}`)
      continue
    }

    if (existingCmd === cmdContent) {
      log('ok', `  ✓ command 已是最新: /${name}`)
    } else {
      await writeFile(dstCmd, cmdContent, 'utf8')
      if (existingCmd === null) {
        log('ok', `  ✓ 安装 command: /${name}`)
      } else {
        log('ok', `  ↻ 更新 command: /${name}`)
      }
    }
  }

  // 5. 总结
  console.log()
  if (CHECK_ONLY) {
    log('info', '检查完毕。要去实际安装/更新，去掉 --check 再跑一次。')
  } else {
    if (installed === 0 && updated === 0) {
      log('ok', `✓ 所有 asset 都已是最新，无需更新`)
    } else {
      log('ok', `✓ 完成：新装 ${installed}，更新 ${updated}，跳过 ${skipped}`)
    }
    console.log()
    log('info', '── 下一步 ──')
    log('info', `1. 创建创作目录（首次）: ${isWindows ? 'D:\\秋日创作\\' : '~/秋日创作/'}`)
    log('info', `2. ZCode 启动时打开此目录作为工作目录`)
    log('info', `3. 浏览器桥模式授权时也选同一个目录`)
    log('info', `4. 重启 ZCode 让 skill 生效，然后试 /写 或 /古文`)
  }
  console.log()
}

main().catch((err) => {
  log('err', `✗ 安装失败: ${err?.message ?? err}`)
  console.error(err)
  process.exit(1)
})
