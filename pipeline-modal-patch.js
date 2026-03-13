// pipeline-modal-patch.js
// Run with: node pipeline-modal-patch.js

const fs = require('fs');
const path = require('path');

const filePath = path.join(process.cwd(), 'app/portals/admin/page.tsx');

console.log('Reading file...');
let content = fs.readFileSync(filePath, 'utf8');

// Step 1: Add PartnerDetailModal to imports
console.log('Step 1: Adding PartnerDetailModal import...');
if (!content.includes('PartnerDetailModal')) {
  // Find the import from @/components/admin and add PartnerDetailModal
  content = content.replace(
    /import \{ (VenuesTab, DevicesTab, AnalyticsTab.*?FormsTab.*?) \} from '@\/components\/admin'/,
    "import { $1, PartnerDetailModal } from '@/components/admin'"
  );
  console.log('  ✓ Import added');
} else {
  console.log('  ✓ Import already exists');
}

// Step 2: Add state for selected pipeline partner
console.log('Step 2: Adding selectedPipelinePartner state...');
if (!content.includes('selectedPipelinePartner')) {
  // Find pipelineLoading state and add after it
  content = content.replace(
    /const \[pipelineLoading, setPipelineLoading\] = useState\(false\)/,
    `const [pipelineLoading, setPipelineLoading] = useState(false)
  const [selectedPipelinePartner, setSelectedPipelinePartner] = useState<any>(null)`
  );
  console.log('  ✓ State added');
} else {
  console.log('  ✓ State already exists');
}

// Step 3: Replace Pipeline view Link with button
console.log('Step 3: Replacing Pipeline view Link with button...');
// Pattern: <Link href={`/admin/pipeline/partners/${partner.id}`} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg" title="View">
//            <Eye className="w-4 h-4" />
//          </Link>

const linkPattern = /<Link\s+href=\{`\/admin\/pipeline\/partners\/\$\{partner\.id\}`\}\s+className="p-2 text-\[#64748B\] hover:text-white hover:bg-\[#2D3B5F\] rounded-lg"\s+title="View">\s*<Eye className="w-4 h-4" \/>\s*<\/Link>/g;

if (linkPattern.test(content)) {
  content = content.replace(
    linkPattern,
    `<button onClick={() => setSelectedPipelinePartner(partner)} className="p-2 text-[#64748B] hover:text-white hover:bg-[#2D3B5F] rounded-lg" title="View">
                          <Eye className="w-4 h-4" />
                        </button>`
  );
  console.log('  ✓ Link replaced with button');
} else {
  // Try alternate pattern matching
  console.log('  ! Primary pattern not found, trying alternate...');
  
  // More flexible pattern
  const altPattern = /href=\{`\/admin\/pipeline\/partners\/\$\{partner\.id\}`\}/g;
  if (altPattern.test(content)) {
    content = content.replace(
      /(<)Link(\s+)href=\{`\/admin\/pipeline\/partners\/\$\{partner\.id\}`\}(\s+)(className="p-2[^"]*")\s+(title="View">)/g,
      '$1button$2onClick={() => setSelectedPipelinePartner(partner)}$3$4 $5'
    );
    content = content.replace(/<\/Link>(\s*(?:<!--.*?-->)?\s*<button onClick=\{)/g, '</button>$1');
    console.log('  ✓ Alternate replacement applied');
  } else {
    console.log('  ✗ Could not find Link pattern - may need manual update');
  }
}

// Step 4: Add the modal component before final closing tags
console.log('Step 4: Adding PartnerDetailModal component...');
if (!content.includes('{selectedPipelinePartner && (')) {
  // Find a good insertion point - before the last few closing divs
  // Look for pattern like "      </div>\n    )\n  }" at the end
  
  const modalCode = `
      {/* Partner Detail Modal */}
      {selectedPipelinePartner && (
        <PartnerDetailModal
          partner={selectedPipelinePartner}
          onClose={() => setSelectedPipelinePartner(null)}
          onUpdate={() => {
            fetchPipeline()
            setSelectedPipelinePartner(null)
          }}
        />
      )}
`;
  
  // Find the end of the return statement - look for pattern before final closing
  // Insert before the last </div> that's followed by ) and }
  const endPattern = /(\s*<\/div>\s*\)\s*\}\s*)$/;
  
  if (endPattern.test(content)) {
    content = content.replace(endPattern, modalCode + '$1');
    console.log('  ✓ Modal component added');
  } else {
    console.log('  ✗ Could not find insertion point - adding before final closing');
    // Fallback: insert before very last }
    content = content.replace(/\}\s*$/, modalCode + '\n}');
  }
} else {
  console.log('  ✓ Modal component already exists');
}

// Write the file
console.log('\nWriting changes...');
fs.writeFileSync(filePath, content);
console.log('✓ File updated successfully!');

console.log('\n--- Next Steps ---');
console.log('1. Review the changes: git diff app/portals/admin/page.tsx');
console.log('2. Check for TypeScript errors: npx tsc --noEmit --skipLibCheck 2>&1 | head -20');
console.log('3. Commit and push: git add -A && git commit -m "Pipeline uses modal instead of navigation" && git push');
