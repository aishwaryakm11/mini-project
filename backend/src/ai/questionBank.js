import {catalogQuestions} from './catalogQuestions.js';
// Original practice items in ascending difficulty. The first answer in each source row is correct.
const bank = {
  "Cloud Fundamentals":[
    ["Which service rents virtual machines with guest OS control?","IaaS","SaaS","Hosted mail","IaaS leaves guest operating system configuration to the tenant."],
    ["Which storage fits publicly served images identified by keys?","Object storage","CPU cache","A swap partition","Object stores associate a key with each file and support HTTP access."],
    ["Which term describes adding and removing resources as demand changes?","Elasticity","Archiving","Encryption","Elasticity adapts provisioned capacity to current demand."],
    ["A web tier scales from two instances to eight. Which scaling pattern is used?","Horizontal","Vertical","Downsampling","Horizontal scaling increases the instance count."],
    ["An app must read one bucket only. Which permission follows least privilege?","Read objects in that bucket","Write to all buckets","Administer the account","Scope access to the specific resources and operations needed."],
    ["What keeps a stateless web service available during one zone failure?","Healthy replicas across zones with failover","Two replicas in the same zone","A larger server in one zone","Separate zones isolate the failure and failover routes traffic to healthy replicas."],
    ["Which service can reduce repeated long-distance fetches of static images for global users?","An edge CDN","A private subnet","A larger origin disk","A content delivery network can cache images near users."],
    ["An instance is deleted on each deployment. Where should durable uploads live?","An independent persistent object store","Its temporary disk","Its process memory","Independent storage survives replacement of the compute instance."],
    ["A recovery plan permits losing at most 15 minutes of data. Which target captures this?","RPO of 15 minutes","RTO of 15 minutes","Uptime of 99 percent","Recovery point objective measures tolerable data loss in time."],
    ["A queue may deliver a payment message twice. Which design prevents double charging across retries?","Use the same provider-enforced idempotency key per payment","Request a new payment ID on every retry","Increase worker count","The provider recognizes repeated requests with the same key as one operation."]
  ],
  "Java": [
    ["Which keyword creates a subclass?","extends","implements","super","A class extends one superclass and implements interfaces."],
    ["What is 7 / 2 with int operands?","3","3.5","4","Integer division truncates toward zero."],
    ["Which String method compares contents?","equals()","size()","compare()","String overrides equals to compare characters."],
    ["Which collection enforces unique elements?","HashSet","ArrayList","LinkedList","A set rejects duplicates according to equality."],
    ["What does String s = \"A\"; s.concat(\"B\"); leave in s?","A","AB","B","Strings are immutable and the returned string was ignored."],
    ["Which overload runs for f(5) if f(long) and f(Integer) exist?","f(long)","f(Integer)","Ambiguous","Primitive widening is considered before boxing."],
    ["A parent reference points to a child overriding an instance method. Which implementation runs?","Child","Parent","Compilation fails","Dynamic dispatch uses the runtime object for overridden instance methods."],
    ["For List<Integer> a = new ArrayList<>(List.of(3,1,2)), what remains after a.remove(1)?","[3, 2]","[1, 2]","[3, 1]","The primitive int selects the index overload."],
    ["Two distinct objects are equal by equals but have different hash codes. What can happen in a HashMap?","A lookup can miss the equal key","The compiler rejects them","The map always merges them","Equal objects must have equal hash codes for reliable bucket lookup."],
    ["A try block returns x when x is 3. Its finally block only sets x = 7. What int is returned?","3","7","No value","The return expression is evaluated before finally runs. Normal completion preserves that value."]
  ],
  "SQL": [
    ["Which clause filters rows before grouping?","WHERE","HAVING","ORDER BY","WHERE removes individual rows before aggregation."],
    ["Which expression always counts every row, including rows with null values?","COUNT(*)","COUNT(DISTINCT id)","SUM(id)","COUNT with a star counts rows regardless of column values."],
    ["How do you find absent email values stored as NULL?","email IS NULL","email = NULL","email == NULL","An equality comparison with NULL yields unknown."],
    ["Which join keeps every left row and only matching right rows?","LEFT JOIN","INNER JOIN","CROSS JOIN","Unmatched right columns are filled with nulls."],
    ["Which clause selects departments with at least 5 employees after GROUP BY?","HAVING COUNT(*) >= 5","WHERE COUNT(*) >= 5","LIMIT 5","HAVING filters aggregate results."],
    ["A column contains 5, NULL, 5 and 8. What is COUNT(DISTINCT col)?","2","3","4","Nulls are ignored and duplicates count once."],
    ["Two rows have key 1 on the left and three have key 1 on the right. How many inner join rows for key 1?","6","5","3","Every matching pair produces a row."],
    ["After a LEFT JOIN, where should a condition on right.status go to keep left rows with no active matches?","In the ON clause","In WHERE as right.status = 'active'","In ORDER BY","Filtering in ON preserves the unmatched left rows."],
    ["Which window function assigns ranks 1,1,2 for descending scores 95,95,80?","DENSE_RANK()","RANK()","ROW_NUMBER()","Dense ranking gives ties equal ranks and leaves no gaps."],
    ["For IDs 1,2,3 what does WHERE id NOT IN (2,NULL) return under standard SQL?","No rows","1 and 3","Only 2","For 1 and 3 the null comparison makes the condition unknown. Use NOT EXISTS for a null-safe exclusion."]
  ],
  "Python": [
    ["What does len(\"code\") return?","4","3","5","Each character is counted once."],
    ["What is [1, 2, 3][-1]?","3","1","IndexError","Negative indexing starts at the end."],
    ["Which built-in sequence is immutable?","tuple","list","bytearray","A tuple cannot have its entries reassigned."],
    ["What is len(range(2, 8, 2))?","3","4","2","The generated numbers are 2, 4 and 6."],
    ["What does list.append return?","None","The list","The inserted element","append mutates the existing list in place."],
    ["What is len({1, True, 1.0, 2})?","2","3","4","True, 1 and 1.0 compare equal and share a hash."],
    ["After a = [[0]] * 3 and a[0][0] = 9, what is a[2][0]?","9","0","IndexError","List multiplication repeats references to the same inner list."],
    ["What is list(zip([1,2,3], [4]))?","[(1, 4)]","[(1, 4), (2, None), (3, None)]","[1, 4]","By default zip stops at the shortest input."],
    ["A function appends its argument to a default list and returns its length. Two calls omit the list. What lengths result?","1 then 2","1 then 1","2 then 2","Default argument objects are created when the function is defined."],
    ["For fs = [lambda: i for i in range(3)], what does [f() for f in fs] return?","[2, 2, 2]","[0, 1, 2]","[3, 3, 3]","All closures read the same final binding. Bind i as a default argument to capture each value."]
  ],
  "Data Structures": [
    ["Which structure is first in, first out?","Queue","Stack","Heap","Queues remove items in arrival order."],
    ["Which structure supports push and pop at the same end?","Stack","Queue with FIFO removal","Search tree","The last item pushed is popped first."],
    ["What is the time to access an array element by valid index?","O(1)","O(n)","O(log n)","The address follows directly from the index and element size."],
    ["Which traversal of a binary search tree gives sorted keys?","Inorder","Preorder","Postorder","Visit the smaller subtree, node and larger subtree."],
    ["Which structure holds pending vertices in standard breadth-first search?","Queue","Stack","Max heap","FIFO processing visits nearer vertices first."],
    ["What is the worst-case cost of inserting at the start of a packed array of n elements with spare capacity?","O(n)","O(1)","O(log n)","All existing elements move one slot."],
    ["Which pair supports average O(1) lookup and recency updates in an LRU cache?","Hash map and doubly linked list","Sorted array and stack","Binary heap alone","The map finds the node and list links move it in constant time."],
    ["What is the tight worst-case search time in an unbalanced binary search tree of n keys?","O(n)","O(log n)","O(1)","Sorted insertion can produce a chain."],
    ["How many edges are in a connected undirected tree with 50 vertices?","49","50","51","Every vertex except the root has a single parent edge."],
    ["Push 1,2,3,4 in that order into one stack, interleaving pops freely. Which output is impossible?","3,1,2,4","2,1,4,3","3,2,4,1","After popping 3, the 2 still blocks the 1."]
  ],
  "DBMS": [
    ["What links a child row to a parent key?","Foreign key","View","Trigger","A foreign key enforces referential integrity."],
    ["Which property makes a transaction all or nothing?","Atomicity","Durability","Isolation","Atomicity prevents partially applied transactions."],
    ["Which command undoes an uncommitted transaction?","ROLLBACK","COMMIT","SELECT","Rollback discards uncommitted changes."],
    ["Which property keeps committed changes after recovery from a crash?","Durability","Isolation","Atomicity","Durability preserves changes once commit succeeds."],
    ["What is a candidate key?","A minimal set uniquely identifying each row","Any indexed column","Every nullable attribute","Removing an attribute from a candidate key destroys uniqueness."],
    ["Which normal form removes partial dependencies of non-prime attributes on a candidate key in a 1NF relation?","2NF","1NF alone","Unnormalized form","Second normal form requires dependence on the full key."],
    ["Reading a value written by a transaction that later rolls back is called what?","Dirty read","Phantom read","Deadlock","The read saw another transaction's uncommitted data."],
    ["What guarantees conflict serializability of a schedule?","An acyclic precedence graph","Equal transaction lengths","A graph containing a directed cycle","A topological order gives a serial order when no cycle exists."],
    ["In R(A,B,C) with only A to B and B to C, which dependency violates BCNF?","B to C","A to B","A to BC","B does not determine A, so B is not a superkey."],
    ["In R(A,B,C,D) with A to B, BC to D and D to A, which set is NOT a candidate key?","AB","AC","CD","AB cannot derive C. AC derives B then D, and CD derives A then B."]
  ],
  "Quantitative Aptitude": [
    ["What is 15% of 240?","36","24","48","Multiply 240 by 0.15."],
    ["A train travels 150 km in 2.5 hours. Average speed in km/h?","60","65","75","Divide distance by time."],
    ["Split 80 in the ratio 3 to 5. What is the larger part?","50","30","40","Five of eight equal parts are worth 50."],
    ["After a 20% discount the price is 640. Original price?","800","768","820","Divide 640 by 0.8."],
    ["The mean of five scores is 62. Remove a score of 70. New mean?","60","58","64","Subtract 70 from 310 and divide by 4."],
    ["A and B finish a job alone in 6 and 12 days. Days to finish together at constant rates?","4","3","9","The combined daily rate is 1/6 plus 1/12."],
    ["A price rises 20% then falls 20%. What is the net change?","4% decrease","No change","4% increase","The multiplier is 1.2 times 0.8, or 0.96."],
    ["A driver covers equal distances at 40 and 60 km/h. Average speed in km/h?","48","50","52","Use twice the product divided by the sum for equal distances."],
    ["A bag has 3 red and 2 blue balls. Probability of two red draws without replacement?","3/10","9/25","2/5","Multiply 3/5 by 2/4."],
    ["A and B finish in 12 days, B and C in 15, C and A in 20. Days for A alone at constant rates?","30","24","20","Twice A's rate is 1/12 plus 1/20 minus 1/15, which equals 1/15."]
  ],
  "Logical Reasoning": [
    ["Double each term. What follows 3, 6, 12, 24?","48","36","54","Multiply 24 by 2."],
    ["Face north, turn right twice and then left. Which way are you facing?","East","North","West","The net turn is one right turn."],
    ["A finishes before B and after C. Who finishes first among the three?","C","A","B","The ordering is C, A, B."],
    ["All A are B. No B are C. What must follow?","No A are C","All C are A","Some A are C","The entire set A lies outside C."],
    ["Move each letter one step forward in the alphabet. How is JAVA coded?","KBWB","KAWA","IBUZ","J becomes K, A becomes B and V becomes W."],
    ["R is 8th from the front and 13th from the back. How many people are in the line?","20","21","19","Add both ranks and subtract one for R."],
    ["If P implies Q and Q implies R, and R is false, which is certain?","P is false","P is true","Q is true","Use the contrapositive of each implication."],
    ["Four slots contain A,B,C,D once each. C is last, A immediately precedes B and D is not first. Who is second?","B","D","A","The only ordering is A, B, D, C."],
    ["Exactly one of A and B attends. B attends only if C attends. C is absent. Who attends?","A only","B only","Neither","Without C, B cannot attend. Exactly one forces A."],
    ["One of A,B,C took a key. A says B took it. B says C took it. C says B is lying. Exactly one statement is true. Who cannot have taken it?","B","A","C","B and C make opposite claims, so one is true. A must be false."]
  ],
  "Verbal Ability": [
    ["Which word is closest to concise?","Brief","Complex","Delayed","Concise means expressing an idea in few words."],
    ["Choose the correct verb. Each candidate ___ a laptop.","has","have","having","Each takes a singular verb."],
    ["Which sentence is in active voice?","Riya fixed the bug.","The bug was fixed by Riya.","The bug was being fixed.","The subject performs the action."],
    ["Which word fits? The team completed the task ___ the outage.","despite","although","because","Despite takes a noun phrase directly."],
    ["Choose the correct construction.","She is good at solving problems.","She is good in solve problems.","She is good to solving problems.","Good at is followed by a noun or gerund."],
    ["Which update is most specific?","I fixed the login timeout and verified three retries.","I did some work.","The thing seems okay.","The specific update names the problem, action and check."],
    ["Choose the parallel construction.","The role involves coding, testing and debugging.","The role involves coding, to test and debugging.","The role involves code, testing and to debug.","All three items use the same grammatical form."],
    ["Only applicants who passed the test were interviewed. Which follows?","Every interviewee passed the test.","Every successful test taker was interviewed.","No one passed the test.","Passing is a necessary condition for an interview."],
    ["Of 100 applications, 60 were complete and 20 of those were shortlisted. Which statement is supported?","One third of complete applications were shortlisted.","One fifth of complete applications were shortlisted.","All incomplete applications were rejected.","Twenty divided by sixty is one third. No result is given for incomplete applications."],
    ["After mentoring began, interview success rose. Attendance was optional and experienced students attended most. What most weakens a causal claim?","Experience could explain the improvement.","Mentoring preceded interviews.","The interviews had a fixed duration.","Self-selection could account for the observed difference."]
  ],
  "Algorithms": [
    ["Which search repeatedly halves a sorted array?","Binary search","Linear search","Depth-first search","Comparison with the middle item removes half the candidates."],
    ["Which technique tries the locally best available choice?","Greedy","Backtracking","Exhaustive enumeration","A greedy step makes a local choice without trying every combination."],
    ["What stops recursive calls in a terminating recursion?","Base case","Global variable","Nested loop","At the base case the function returns directly."],
    ["Which algorithm finds shortest paths by number of edges in an unweighted graph?","BFS","DFS in arbitrary order","Insertion sort","Breadth-first traversal visits nodes in increasing distance."],
    ["Which sorting algorithm has guaranteed O(n log n) time in its standard array implementation?","Merge sort","Selection sort","Bubble sort","Each of logarithmically many levels processes all elements once."],
    ["A loop doubles i from 1 until i reaches n. How many iterations asymptotically?","Theta(log n)","Theta(n)","Theta(n squared)","After k iterations the counter is 2 raised to k."],
    ["What makes memoization effective in a recursive solution?","Repeated subproblems","Every input is unique","Only one recursive call ever occurs","Cached answers avoid solving the same state repeatedly."],
    ["For one pass over n unsorted numbers, which structure enables expected O(n) two-sum existence testing?","Hash set of prior values","Unsorted linked list alone","Stack with linear search","Look up the complement before storing the current number."],
    ["For intervals with start and finish times, which greedy rule maximizes the count of non-overlapping intervals on one machine?","Earliest finish first","Shortest duration first","Earliest start first","An earliest finish leaves the most room for the remaining schedule."],
    ["An array may contain negatives. To count subarrays summing to k in expected linear time, what do you store?","Frequencies of previous prefix sums starting with zero once","Only the largest element","Only the two sliding window endpoints","At prefix sum s, add the count of s minus k before recording s. The initial zero handles a prefix starting at index zero."]
  ],
  "Object-Oriented Programming": [
    ["What is an instance of a class called?","Object","Package","Compiler","Objects are concrete instances of a class."],
    ["Which concept bundles state with operations and controls access?","Encapsulation","Recursion","Sorting","Encapsulation protects an object's internal state."],
    ["A Car has an Engine. Which relationship is expressed?","Has-a","Is-a","Overrides","An engine is a component of a car."],
    ["Same method name with different parameter lists in Java is called what?","Overloading","Overriding","Casting","Overload selection depends on the argument types and count."],
    ["What does a Java interface mainly specify?","A contract for implementing types","An object instance","A database schema","A caller can rely on that contract across implementations."],
    ["Which design makes a payment service easier to test?","Inject a payment interface","Construct a real gateway inside every method","Use a global mutable gateway","An injected dependency can be replaced with a test double."],
    ["A Java subclass changes only a method's return type to an unrelated type. What happens?","Compilation fails","A valid overload is created","Runtime chooses by result type","Return type alone cannot overload and overriding needs a compatible return type."],
    ["A base class promises withdrawals up to the balance. Its subtype always rejects them. Which principle suffers?","Liskov substitution","Single responsibility only","Interface naming","A caller cannot substitute the subtype while preserving the base contract."],
    ["Adding a new export format requires editing a central switch in five classes. Which design most reduces those edits?","A common exporter interface with registered implementations","More switches in each class","A public variable for each format","Extension through implementations keeps existing clients stable."],
    ["A Java class implements two unrelated interfaces with conflicting default methods of identical signature. No superclass supplies one. What must it do?","Override the method to resolve the conflict","Use the first interface automatically","Inherit both and decide at runtime","The class must explicitly resolve the ambiguity, optionally delegating to one interface default."]
  ]
};

const fourth=[
 'Managed DNS|A CPU register|Sharding|Compression|Delete objects in that bucket|Daily snapshots alone|A central log collector|Its local build cache|RTO of 60 minutes|Reduce the polling interval',
 'inherits|2|matchesExactly()|Vector|BA|Neither method|Both in sequence|[1, 3]|All keys become immutable|0',
 'DISTINCT|MAX(id)|email <> NULL|RIGHT JOIN|ORDER BY COUNT(*)|1|9|In GROUP BY|NTILE(3)|Only 1',
 '2|2|range converted to a list|5|True|1|None|[(4, 1)]|0 then 1|[1, 1, 1]',
 'Binary search tree|Min heap|O(n squared)|Level order|Balanced tree|O(n squared)|Two queues with linear scans|O(n squared)|48|4,3,2,1',
 'Sequence|Consistency|GRANT|Consistency|Any nonempty column|Zero normal form|Lost update|Identical transaction start times|A to C|BC',
 '42|55|60|840|59|6|2% decrease|45|1/5|15',
 '42|South|Cannot tell|All B are A|JAWB|22|P and Q are both true|C|Both A and B|All three are possible',
 'Lengthy|are having|The issue was resolved.|even though|She is good for solve problems.|Some checks are done.|The role involves to code, testing and debug.|All applicants were interviewed.|Half of complete applications were shortlisted.|Applications had a deadline.',
 'Selection sort|Breadth-first search|A loop counter alone|Topological ordering alone|Insertion sort|Theta(1)|No subproblem ever recurs|A single running maximum|Latest finish first|Only the total sum',
 'Namespace|Inlining|Extends|Shadowing|A single memory address|Use a hard-coded static vendor client|Both methods execute|Database normalization|Duplicate the switch in every client|Use the last interface automatically'
];
export const quizzes=[...Object.keys(bank),...Object.keys(catalogQuestions)];
const aliases=new Map(Object.entries({
  'communication skills':'communication','aptitude':'quantitative aptitude','cybersecurity':'cyber security basics',
  'cyber security':'cyber security basics','nodejs':'node.js','reactjs':'react','powerbi':'power bi',
  'html & css':'html and css','js':'javascript','ml':'machine learning','oop':'object-oriented programming',
  'c programming':'c','cpp':'c++','python3':'python','core java':'java','os':'operating systems'
}));
function shuffle(items){
  for(let n=items.length-1;n>0;n--){
    const at=Math.floor(Math.random()*(n+1));
    [items[at],items[n]]=[items[n],items[at]];
  }
  return items;
}
export function createQuiz(skill){
  const name=skill.trim().toLowerCase().replace(/\s+/g,' ');
  const index=quizzes.findIndex(q=>q.toLowerCase()===(aliases.get(name)||name));
  if(index<0)return null;
  const extra=catalogQuestions[quizzes[index]];
  if(extra)return extra.map(({prompt,answer,why,others},i)=>({
    prompt,answer,why,options:shuffle([answer,...shuffle([...others]).slice(0,3)]),
    level:i<3?'Easy':i<7?'Medium':'Difficult',marks:1
  }));
  return bank[quizzes[index]].map(([prompt,answer,b,c,why],i)=>{
    const options=[answer,b,c,fourth[index].split('|')[i]];
    shuffle(options);
    return {prompt,answer,options,why,level:i<3?'Easy':i<7?'Medium':'Difficult',marks:1};
  });
}
export function grade(items,answers){
  const missed=[];
  items.forEach(({answer,prompt,why},i)=>{
    if(answers[i]!==answer)missed.push((i+1)+'. '+prompt+'\nCorrect: '+answer+'\n'+why);
  });
  return {score:items.length-missed.length,missed};
}
