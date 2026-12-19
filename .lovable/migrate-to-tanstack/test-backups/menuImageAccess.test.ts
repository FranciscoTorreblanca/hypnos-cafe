import { describe, expect, it } from "vitest";
import { authorizedImagePaths } from "../../supabase/functions/menu-image-links/access";

const ownBusiness = "11111111-1111-4111-8111-111111111111";
const otherBusiness = "22222222-2222-4222-8222-222222222222";
const own = `${ownBusiness}/item.png`;
const other = `${otherBusiness}/item.png`;

describe("menu image authorization", () => {
  it("allows team images only for verified business memberships", () => {
    expect(authorizedImagePaths([own, other], [ownBusiness], [])).toEqual([own]);
  });
  it("denies all private paths to anonymous visitors", () => {
    expect(authorizedImagePaths([own, other], [], [])).toEqual([]);
  });
  it("allows only exact published paths to anonymous visitors", () => {
    expect(authorizedImagePaths([own, other], [], [{ path: own, businessId: ownBusiness }])).toEqual([own]);
  });
  it("rejects cross-business publication links", () => {
    expect(authorizedImagePaths([other], [], [{ path: other, businessId: ownBusiness }])).toEqual([]);
  });
  it("allows verified superadministrators but rejects malformed paths", () => {
    expect(authorizedImagePaths([own, other, `${ownBusiness}/../private.png`, "invalid/image.png"], [], [], true)).toEqual([own, other]);
  });
});