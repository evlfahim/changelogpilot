#!/usr/bin/env node
import { Command } from 'commander';
import { CORE_VERSION } from '../core/index.js';

const program = new Command();
program
  .name('changelogpilot')
  .description('Local-first release-notes drafter')
  .version(CORE_VERSION);

program
  .command('draft')
  .description('Draft a changelog from git log, issues and notes')
  .action(() => {
    console.log('changelogpilot draft: not implemented yet');
  });

program.parse();
