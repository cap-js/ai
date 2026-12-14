import path from 'path';
import { describe, test, before, after } from 'node:test';
import assert from 'node:assert';
import cds from '@sap/cds';
import cdsTest from '@cap-js/cds-test';
import { fileURLToPath } from 'url';
// Get __dirname equivalent in ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let { GET, POST, PATCH, axios } = cdsTest(path.join(__dirname, './bookshop'));
axios.defaults.auth = { username: 'alice' };

describe('Classification predictions', () => {
  test('requesting recommendations on active entity return nothing', async () => {
    const { status, data } = await GET('/odata/v4/catalog/Books?$expand=SAP_Recommendations');
    assert.strictEqual(status, 200);
    assert.ok(data.value.length >= 0);
  });

  test('active entity returns SAP_Recommendations as null', async () => {
    const { status, data } = await GET(
      '/odata/v4/catalog/Books(ID=201,IsActiveEntity=true)?$expand=SAP_Recommendations'
    );
    assert.strictEqual(status, 200);
    assert.strictEqual('SAP_Recommendations' in data, true);
    assert.strictEqual(data.SAP_Recommendations, null);
  });

  test('In draft mode recommendations are returned', async () => {
    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { status, data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(data);
    assert.ok(data.SAP_Recommendations);
    assert.ok(data.SAP_Recommendations.author_ID.length);
  });

  test('One recommendation is marked with as default', async () => {
    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { status, data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    for (const recommendation in data.SAP_Recommendations) {
      assert.strictEqual(
        data.SAP_Recommendations[recommendation][0].RecommendedFieldIsSuggestion,
        true
      );
    }
  });

  test('Description is added when field as Common.Text', async () => {
    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { status, data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    const author = await SELECT.one
      .from(`CatalogService.Authors`)
      .where({ ID: data.SAP_Recommendations['author_ID'][0].RecommendedFieldValue });
    assert.strictEqual(
      data.SAP_Recommendations['author_ID'][0].RecommendedFieldDescription,
      author.name
    );
  });

  test('@UI.RecommendationState: 0 disable recommendations for VH field', async () => {
    assert.equal(
      !!cds.model.definitions['CatalogService.Books_Recommendations'].elements[
        'authorWORecommendations_ID'
      ],
      false
    );

    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(!!data.SAP_Recommendations['authorWORecommendations_ID'], false);
  });

  test('@UI.RecommendationState with expression can disable recommendations', async () => {
    assert.equal(
      !!cds.model.definitions['CatalogService.Books_Recommendations'].elements[
        'authorWDynamicRecommendations_ID'
      ],
      true
    );

    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, {
      ID: Math.round(Math.random() * 10000),
      genre_ID: 13
    });
    const { data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(!!data.SAP_Recommendations['authorWDynamicRecommendations_ID'], false);

    await PATCH(`/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)`, { genre_ID: 10 });
    const { data: dataRound2 } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(!!dataRound2.SAP_Recommendations['authorWDynamicRecommendations_ID'], true);
  });

  test('Entity without recommendations is skipped', async () => {
    const { status, data } = await GET(`/odata/v4/catalog/Authors`);
    assert.strictEqual(status, 200);
    assert.ok(data.value.length >= 0);
  });

  test('Recommendations work on entity with a non ID column', async () => {
    const {
      data: { notID }
    } = await POST(`/odata/v4/catalog/BooksWithCustomKey`, {
      notID: Math.round(Math.random() * 10000)
    });
    const { data, status } = await GET(
      `/odata/v4/catalog/BooksWithCustomKey(notID=${notID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(data);
    assert.ok(data.SAP_Recommendations);
    assert.ok(data.SAP_Recommendations.currency_code.length);
  });

  test('Recommendations work on entities with composed keys', async () => {
    const {
      data: { key1, key2 }
    } = await POST(`/odata/v4/catalog/BooksWithComposedKey`, {
      key1: Math.round(Math.random() * 10000),
      key2: Math.round(Math.random() * 10000)
    });
    const { data, status } = await GET(
      `/odata/v4/catalog/BooksWithComposedKey(key1=${key1},key2=${key2},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(data);
    assert.ok(data.SAP_Recommendations);
    assert.ok(data.SAP_Recommendations.currency_code.length);
  });

  test('Recommendations are added to composition targets', async () => {
    // Chapters is a Composition target of Books (which is draft-enabled)
    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { data: chapter } = await POST(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)/chapters`,
      { title: 'Test Chapter' }
    );
    const { status, data } = await GET(
      `/odata/v4/catalog/Chapters(ID=${chapter.ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(data);
    assert.ok(data.SAP_Recommendations);
    assert.ok(data.SAP_Recommendations.genre_ID.length);
  });
});

describe('Regression predictions', () => {
  test('Scalar field with @UI.RecommendationState is included in Recommendations entity', async () => {
    assert.equal(
      !!cds.model.definitions['CatalogService.Books_Recommendations'].elements['price'],
      true
    );
  });

  test('Predictions are returned for scalar field with @UI.RecommendationState', async () => {
    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/Books`, { ID: Math.round(Math.random() * 10000) });
    const { status, data } = await GET(
      `/odata/v4/catalog/Books(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(data.SAP_Recommendations);
    assert.ok(data.SAP_Recommendations.price.length);
    const rec = data.SAP_Recommendations.price[0].RecommendedFieldValue;
    assert.ok(
      typeof rec === 'number' || typeof rec === 'string',
      `RecommendedFieldValue has unexpected type: ${typeof rec}`
    );
    assert.ok(Number.isFinite(Number(rec)), `RecommendedFieldValue is not numeric: ${rec}`);
  });
});

describe('Row-level authorization', () => {
  let capturedContextRows;
  before(async () => {
    const aiCore = await cds.connect.to('AICore');
    aiCore.before('fetchPredictions', (req) => {
      capturedContextRows = req.data.rows;
    });
  });

  test('context sent to AI Core only contains rows the user is authorized to read', async () => {
    capturedContextRows = undefined;

    const {
      data: { ID }
    } = await POST(`/odata/v4/catalog/RestrictedBooks`, {
      ID: Math.round(Math.random() * 100000),
      owner: 'alice'
    });
    const { status } = await GET(
      `/odata/v4/catalog/RestrictedBooks(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);

    assert.ok(capturedContextRows, 'expected fetchPredictions to be called with context rows');

    const owners = capturedContextRows.map((r) => r.owner).filter((o) => o != null);
    const leakedRows = capturedContextRows.filter((r) => r.owner && r.owner !== 'alice');
    assert.deepStrictEqual(
      leakedRows,
      [],
      `context leaked rows not owned by alice: ${JSON.stringify(owners)}`
    );
  });
});

describe('Opt-out via @UI.RecommendationState: 0', () => {
  let captured;
  before(async () => {
    const aiCore = await cds.connect.to('AICore');
    aiCore.before('fetchPredictions', (req) => {
      captured = structuredClone(req.data);
    });
  });

  const readDraftRecommendations = async (entity, payload) => {
    captured = undefined;
    const ID = Math.round(Math.random() * 100000);
    await POST(`/odata/v4/catalog/${entity}`, { ID, ...payload });
    const { status, data } = await GET(
      `/odata/v4/catalog/${entity}(ID=${ID},IsActiveEntity=false)?$expand=SAP_Recommendations`
    );
    assert.strictEqual(status, 200);
    assert.ok(captured, 'expected fetchPredictions to be called');
    const predictedRow = captured.rows.find((r) => r.ID === ID);
    assert.ok(predictedRow, 'expected the draft row to be sent for prediction');
    return {
      data,
      rows: captured.rows,
      predictedRow,
      contextRows: captured.rows.filter((r) => r !== predictedRow)
    };
  };

  const assertNotSent = (rows, elements) => {
    for (const row of rows) {
      for (const ele of elements) {
        assert.ok(!(ele in row), `${ele} must not be sent to AI Core: ${JSON.stringify(row)}`);
      }
    }
  };

  test('opted-out association and its foreign key are not sent as context', async () => {
    // authorWORecommendations is opted out on the db entity and inherited by the projection
    const { rows, predictedRow, contextRows } = await readDraftRecommendations('Books', {
      authorWORecommendations_ID: 101
    });
    assert.ok(contextRows.length > 0);
    assertNotSent(rows, ['authorWORecommendations', 'authorWORecommendations_ID']);
    assert.ok(!captured.predictionColumns.includes('authorWORecommendations_ID'));
    assert.strictEqual(predictedRow.author_ID, '[PREDICT]');
  });

  test('opted-out elements are never sent, other elements and predictions still work', async () => {
    const optedOut = ['reviewer', 'reviewer_ID', 'editor', 'editor_ID', 'secret', 'internalNote'];
    const { data, predictedRow, contextRows } = await readDraftRecommendations('BooksWithOptOuts', {
      title: 'Draft title',
      stock: 7,
      reviewer_ID: 101,
      editor_ID: 107,
      secret: 'draft-secret',
      internalNote: 'draft-note'
    });

    assert.deepStrictEqual(captured.predictionColumns, ['author_ID']);
    assert.strictEqual(contextRows.length, 3);
    assertNotSent(contextRows, optedOut);
    assertNotSent([predictedRow], optedOut);
    assert.ok(!JSON.stringify(captured).match(/secret-|note-|draft-secret|draft-note/));

    for (const row of contextRows) {
      assert.ok(row.title && row.stock != null && row.author_ID != null);
    }
    assert.strictEqual(predictedRow.title, 'Draft title');
    assert.strictEqual(predictedRow.stock, 7);
    assert.strictEqual(predictedRow.author_ID, '[PREDICT]');

    assert.ok(data.SAP_Recommendations.author_ID.length);
    assert.deepStrictEqual(Object.keys(data.SAP_Recommendations), ['author_ID']);
  });

  test('an opted-out foreign key is not sent through its non-opted-out association', async (t) => {
    // CDL drops annotations on generated foreign keys, so the opt-out is set on the
    // served model, as a CSN-level annotation would. Selecting `author` would
    // otherwise return `author_ID` again.
    const authorID = cds.model.definitions['CatalogService.BooksWithOptOuts'].elements.author_ID;
    authorID['@UI.RecommendationState'] = 0;
    t.after(() => delete authorID['@UI.RecommendationState']);

    const { contextRows } = await readDraftRecommendations('BooksWithOptOuts', { title: 'x' });
    assert.strictEqual(contextRows.length, 3);
    assertNotSent(contextRows, ['author', 'author_ID']);
    for (const row of contextRows) assert.ok(row.title && row.stock != null);
  });

  test('an opted-out key is still sent and used to match predictions to rows', async () => {
    const { data, predictedRow, contextRows } = await readDraftRecommendations(
      'BooksWithOptOutKey',
      { title: 'Draft title' }
    );
    assert.strictEqual(contextRows.length, 3);
    assert.ok(contextRows.every((row) => row.ID !== undefined));
    assert.ok(predictedRow.ID !== undefined);
    assert.strictEqual(predictedRow.author_ID, '[PREDICT]');
    // Without ID, matchRow cannot assign the prediction to the draft row
    assert.ok(data.SAP_Recommendations.author_ID.length);
  });
});

describe('Local vector embeddings', () => {
  test('Bookshop exposes an embedding preview', async (t) => {
    if (cds.env.requires.db.impl !== '@cap-js/ai/lib/sqlite/AISQLiteService.js') {
      t.skip('local SQLite embedding sample');
      return;
    }

    const { status, data } = await GET(
      "/odata/v4/catalog/embedding(text='A%20book%20about%20travel')"
    );
    const embedding = JSON.parse(data.value);

    assert.strictEqual(status, 200);
    assert.ok(Array.isArray(embedding));
    assert.ok(embedding.length > 0);
    assert.ok(embedding.every((value) => typeof value === 'number'));
  });
});
