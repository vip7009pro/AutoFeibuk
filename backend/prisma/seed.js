import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
async function main() {
    const email = "admin@example.com";
    const password = "admin123";
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.upsert({
        where: { email },
        update: {},
        create: { email, passwordHash }
    });
    await prisma.facebookAccount.upsert({
        where: { id: "seed_fb_account" },
        update: { userId: user.id },
        create: { id: "seed_fb_account", userId: user.id, cookieData: null }
    });
    const page = await prisma.managedPage.upsert({
        where: { userId_facebookPageId: { userId: user.id, facebookPageId: "mock_page_1" } },
        update: { pageName: "Tech News VN" },
        create: {
            userId: user.id,
            facebookPageId: "mock_page_1",
            pageName: "Tech News VN",
            pageType: "page"
        }
    });
    await prisma.automationJob.upsert({
        where: { managedPageId: page.id },
        update: { status: "paused", scanIntervalSeconds: 300 },
        create: { managedPageId: page.id, status: "paused", scanIntervalSeconds: 300 }
    });
    await prisma.sourcePage.createMany({
        data: [
            {
                managedPageId: page.id,
                sourcePageName: "Samsung Vietnam",
                sourcePageUrl: "https://facebook.com/samsungvietnam",
                active: true
            },
            {
                managedPageId: page.id,
                sourcePageName: "The Verge",
                sourcePageUrl: "https://facebook.com/theverge",
                active: true
            }
        ],
        skipDuplicates: true
    });
}
main()
    .then(async () => {
    await prisma.$disconnect();
})
    .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
});
